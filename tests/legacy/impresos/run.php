<?php
require __DIR__ . '/harness.php';
$fixture = json_decode(file_get_contents(__DIR__.'/fixtures.json'), true, 512, JSON_THROW_ON_ERROR);
$failures = 0;
set_error_handler(function ($level, $message, $file, $line) {
    throw new ErrorException($message, 0, $level, $file, $line);
}, E_WARNING | E_NOTICE);

function check($name, $test) {
    global $failures, $fixture;
    try {
        $test($fixture);
        echo "ok $name\n";
    } catch (Throwable $e) {
        ++$failures;
        fwrite(STDERR, "FAIL $name: $e\n");
    }
}

check('GetList and GetListTable: search, range, supplier, paging and state gates', function ($f) {
    $r = new Request();
    $db = $r->db;
    foreach (['BtnEditPpto','BtnDupliPpto','BtnReplacePpto','BtnAddOrderPpto','BtnAnulePpto'] as $name) {
        $db->reads['sys_roles_button r'][] = compact('name');
    }
    $r->run('GetList', 9);
    same('PRESUPUESTO DE IMPRESO', $db->views['V_Panel']['tittle']);
    $db->called('where','b.application','IMPRESO');
    $db->called('where','r.id_rol',23);
    $db->get = ['start'=>2,'length'=>5,'draw'=>3,'search[value]'=>'Ana'];
    foreach ([1,5,47,9999] as $state) $db->reads['impresos im'][] = ['id_estado'=>$state] + $f['listing'];
    $out = $r->run('GetListTable',9,42,'2026-01-01','2026-01-31',34);
    $db->called('limit',5,2);
    $db->called('where','imp_id',42);
    $db->called('where','im.pvcl_id_prov',34);
    $db->called('where',"im.imp_fecha between '2026-01-01' AND DATE_ADD('2026-01-31', INTERVAL 1 DAY) ");
    $db->called('like','imp_id','Ana');
    foreach (['e.est_nombre','imp_total','c.nombre','ca.camp_nombre','u.usr_nombre','p.nombre'] as $column) {
        $db->called('or_like',$column,'Ana');
    }
    same(3,$out['draw']);
    same(4,$out['recordsFiltered']);
    same('Ana',$out['datos'][0][5]);
    same('11.781',$out['datos'][0][7]);
    [$active,$printed,$pending,$void] = array_column($out['datos'],6);
    foreach (['Editar','Anular','Duplicar','Add Orden','Soporte de Pauta'] as $action) has($active,$action);
    has($printed,'Editar',false);
    has($printed,'Anular');
    has($pending,'Reemplazar');
    has($void,'Ver Anulación');
    has($void,'Soporte de Pauta',false);
    has($void,'Imprimir Orden');
    $db->reads['sys_roles_button r'] = [];
    $menu = $r->run('GetListTable',9,'all','all','all','all')['datos'][0][6];
    foreach (['Editar','Anular','Duplicar','Add Orden'] as $action) has($menu,$action,false);
});

foreach (['NewP'=>'V_Form_New','Edit'=>'V_Form_Update'] as $method=>$view) {
    check($method.' catalogs', function () use ($method,$view) {
        $r = new Request();
        $db = $r->db;
        $db->reads['impresos im'] = [['cliente'=>12]];
        $db->reads['cat_elementos'] = [['elem_id'=>2]];
        $db->reads['cat_concepto'] = [['concp_id'=>3]];
        $db->reads['ordenes'] = [['ord_id'=>71]];
        $r->run($method,...($method === 'Edit' ? [42,9] : [9]));
        $data = $db->views[$view];
        same('impresos',$data['tabla']);
        same(2,$data['elementos'][0]->elem_id);
        same(3,$data['conceptos'][0]->concp_id);
        $db->called('where','id_categoria',9);
        $db->called('where','proveedor',1);
        if ($method === 'Edit') {
            same(71,$data['orden']->ord_id);
            $db->called('where','d.imp_id',42);
            $db->called('where','c.contra_parte',12);
        }
    });
}
check('LoadSelect', function () {
    $r = new Request(['cliente'=>12]);
    $r->db->reads['sys_contratos c'] = [['id'=>8]];
    same(['campanas'=>[],'rubros'=>[],'contratos'=>[['id'=>8]]],$r->run('LoadSelect'));
    $r->db->called('where','pvcl_id',12);
    $r->db->called('where','c.old',0);
});

foreach (['InsertInfo','InsertInfoMore'] as $method) {
    check($method.' creates order and advances sequence only on success', function ($f) use ($method) {
        $post = $f['header'] + ['tipo'=>9,'ord_observacion'=>'Orden'];
        if ($method === 'InsertInfoMore') $post['tabla'] = 'impresos';
        $r = new Request($post);
        $r->db->ids = [43,71];
        same(['res'=>'OK','id'=>43],$r->run($method));
        $w = $r->db->writes;
        same($f['header'] + ['imp_id'=>43],$w['insert']['impresos'][0]);
        $order = $w['insert']['ordenes'][0];
        same([43,'impresos','Orden','-1',34],[$order['doc_id'],$order['tpo_doc'],$order['ord_observacion'],$order['num_impresiones'],$order['pvcl_id_prov']]);
        same([['consecutivo'=>43]],$w['update']['sys_consecutivos']);
        $r->db->called('where','tipo','presupuesto');
        $r = new Request($post);
        $r->db->fail = true;
        same(['res'=>'error','msg'=>'ERROR fixture','id'=>'0'],$r->run($method));
        same([],$r->db->writes);
    });
}
check('UpdateInfo separates order; AddOrder only changes customer reference', function ($f) {
    $r = new Request($f['header'] + ['tipo'=>9,'ppto'=>42,'tabla'=>'impresos','total'=>11781,'ord_id'=>71,'ord_observacion'=>'Texto']);
    same(['res'=>'OK'],$r->run('UpdateInfo'));
    same(['ordenes'=>[['pvcl_id_prov'=>34,'ord_observacion'=>'Texto']], 'impresos'=>[$f['header'] + ['usr_mod'=>17]]],$r->db->writes['update']);
    $r->db->called('where','ord_id',71);
    $r = new Request();
    same(['res'=>'OK'],$r->run('AddOrder',42,9,'OC-42'));
    same(['update'=>['impresos'=>[['imp_numorden'=>'OC-42']]]],$r->db->writes);
    $r->db->called('where','imp_id',42);
});

check('GetRowDetailppto', function ($f) {
    $r = new Request(['table'=>'det_impresos','field'=>'dimp_id','id_detalle'=>70]);
    $r->db->reads['det_impresos'] = [$f['detail']];
    same($f['detail'],$r->run('GetRowDetailppto'));
    $r->db->called('where','dimp_id',70);
});

function detailRequest($post, $f, $delete = false) {
    $r = new Request(['tipo'=>9] + $post);
    $r->db->ids = [70];
    $r->db->reads['all_presup'] = [['estado'=>1]];
    $r->db->reads['det_impresos'] = [['valor'=>$delete ? 0 : 10000]];
    $r->db->reads['impresos'] = [['pvcl_id_clie'=>12,'total'=>$delete ? 0 : $f['totals']['budget']]];
    return $r;
}
foreach (['AddDetail','UpdateDetail','DeleteDetail'] as $method) {
    check($method.' propagates aggregate and tax projection', function ($f) use ($method) {
        $delete = $method === 'DeleteDetail';
        $post = $delete ? ['ppto'=>42,'id_detalle'=>70] : $f['detail'];
        if ($method === 'UpdateDetail') $post['dimp_id'] = 70;
        $r = detailRequest($post,$f,$delete);
        same('OK',$r->run($method)['res']);
        $w = $r->db->writes;
        if ($delete) same('det_impresos',$w['delete'][0]);
        else same($post,$w[$method === 'AddDetail' ? 'insert' : 'update']['det_impresos'][0]);
        if ($method !== 'AddDetail') $r->db->called('where','dimp_id',70);
        same([['imp_valor'=>$delete ? 0 : 10000],['imp_total'=>$delete ? 0 : 11781]],array_slice($w['update']['impresos'],0,2));
        if ($method !== 'UpdateDetail') {
            $r = detailRequest($post,$f);
            $r->db->reads['all_presup'] = [['estado'=>5]];
            same('El presupuesto debe estar activo para ser modificado',$r->run($method)['res']);
            same([],$r->db->writes);
        }
    });
}
check('credit rejection reverses added item and blocks duplication', function ($f) {
    $r = detailRequest($f['detail'],$f);
    $r->locked = true;
    same(['res'=>'OK','reverse'=>'OK','msg'=>'credit'],$r->run('AddDetail'));
    same('det_impresos',$r->db->writes['delete'][0]);
    $r->db->called('where','dimp_id',70);
    $r = new Request(['cliente'=>12,'total'=>11781,'tipo'=>9,'ppto'=>42]);
    $r->locked = true;
    same('LOCKED',$r->run('Copy')['res']);
    same([],$r->db->writes);
});

require __DIR__.'/operations.php';
if ($failures) exit(1);
// This legacy path calls exit(). Verify its status and lack of writes on shutdown.
$r = new Request(['tipo'=>9,'ppto'=>42,'motivo'=>'']);
register_shutdown_function(function () use ($r) {
    same(411,http_response_code());
    same([],$r->db->writes);
    echo "ok AnulePpto requires reason\n";
});
$r->AnulePpto();
throw new RuntimeException('Expected exit');
