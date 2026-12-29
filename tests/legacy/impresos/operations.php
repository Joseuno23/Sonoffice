<?php
check('searchOrdCosto old and current validations', function ($f) {
    $post = ['tipo'=>9,'cliente'=>12,'proveedor'=>34,'iva'=>19];
    foreach ([500=>'ord_costos',501=>'sys_orden_costos'] as $id=>$table) {
        $r = new Request($post + ['orden'=>$id]);
        same('Esta orden no existe',$r->run('searchOrdCosto')['msg']);
        $states = $id === 500 ? [9999,39,38] : [4,8,25];
        foreach (array_combine($states,['anulada','finalizada','esperando']) as $state=>$message) {
            $r->db->reads[$table] = [['id_estado'=>$state] + $f['cost']];
            has($r->run('searchOrdCosto')['msg'],$message);
        }
        foreach ([['id_cliente',2,'otro cliente'],['id_proveedor',2,'otro proveedor'],['tipo_ppto',3,'otro tipo'],['tipo','I','Interna'],['iva',5,'iva (5%)']] as [$key,$value,$message]) {
            $r->db->reads[$table] = [[$key=>$value] + $f['cost']];
            has($r->run('searchOrdCosto')['msg'],$message);
        }
        $r->db->reads[$table] = [$f['cost']];
        $r->db->reads[$id === 500 ? 'det_ordcostos' : 'sys_detalle_costo'] = [['id_detalle'=>61,'detalle'=>'Papel','total'=>11000,'total_cobrado'=>1000]];
        $out = $r->run('searchOrdCosto');
        same('OK',$out['res']);
        has($out['table'],"addDetailPpto(61,10000,$id)");
        same([],$r->db->writes);
    }
});

check('addDetailPpto partial allocation preserves order state', function ($f) {
    $r = detailRequest(['dimp_total'=>4000,'ppto'=>42,'detalle_orden'=>61,'ordcos_id'=>501,'valor_asignado_oc'=>4000] + $f['detail'],$f);
    $r->db->reads['sys_detalle_costo'] = [['total_cobrado'=>1000]];
    $r->db->reads['sys_orden_costos'] = [$f['cost']];
    $r->db->reads['sys_oc_ppto o'] = [['cobrado'=>5000]];
    same('OK',$r->run('addDetailPpto')['res']);
    $w = $r->db->writes;
    same(4000,$w['insert']['sys_oc_ppto'][0]['cobrado_item']);
    same(4000,$w['insert']['det_impresos'][0]['dimp_total']);
    same([['total_cobrado'=>5000]],$w['update']['sys_detalle_costo']);
    same([['cobrado'=>5000,'faltante'=>6000]],$w['update']['sys_orden_costos']);
});

check('addDetailPpto closes fully charged cost order', function ($f) {
    $r = detailRequest($f['detail'] + ['ppto'=>42,'detalle_orden'=>61,'ordcos_id'=>501,'valor_asignado_oc'=>10000],$f);
    $r->db->reads['sys_detalle_costo'] = [['total_cobrado'=>1000]];
    $r->db->reads['sys_orden_costos'] = [$f['cost']];
    $r->db->reads['sys_oc_ppto o'] = [['cobrado'=>11000]];
    same('OK',$r->run('addDetailPpto')['res']);
    $w = $r->db->writes;
    same([$f['link']],$w['insert']['sys_oc_ppto']);
    same(501,$w['insert']['det_impresos'][0]['ordcos_id']);
    same([['total_cobrado'=>11000]],$w['update']['sys_detalle_costo']);
    same([['cobrado'=>11000,'faltante'=>0,'id_estado'=>8]],$w['update']['sys_orden_costos']);
    same([['imp_valor'=>10000],['imp_total'=>11781]],$w['update']['impresos']);
});

foreach (['DeleteDetailOc','AnulePpto'] as $method) {
    check($method.' reverses charge and reopens order', function ($f) use ($method) {
        $post = $method === 'DeleteDetailOc' ? ['id_detalle'=>70] : ['motivo'=>'Error'];
        $r = detailRequest($post + ['ppto'=>42],$f,true);
        $db = $r->db;
        $db->reads['det_impresos d'] = [['id_detalle'=>70,'orden_costo'=>501]];
        $db->reads['sys_oc_ppto'] = [$f['link']];
        $db->reads['sys_detalle_costo'] = [['total_cobrado'=>11000]];
        $db->reads['sys_oc_ppto o'] = [['cobrado'=>1000]];
        $db->reads['sys_orden_costos'] = [['id_estado'=>8] + $f['cost']];
        $db->reads['impresos'] = [['est_id'=>1,'total'=>0]];
        same(['res'=>'OK'],$r->run($method));
        $w = $db->writes;
        same([['total_cobrado'=>1000]],$w['update']['sys_detalle_costo']);
        same([['cobrado'=>1000,'faltante'=>10000,'id_estado'=>27]],$w['update']['sys_orden_costos']);
        same(true,in_array('sys_oc_ppto',$w['delete']));
        $db->called('where','id_detalle_ppto',70);
        $db->called('where','modulo',9);
        same($method === 'DeleteDetailOc',in_array('det_impresos',$w['delete']));
        if ($method === 'AnulePpto') {
            $change = end($w['update']['impresos']);
            same(9999,$change['est_id']);
            same(false,$change['consecutivo_anulacion']);
            same('Presupuesto anulado por Ana. Cobraba las ordenes 501. Motivo: Error',$change['imp_observacion']);
            same(false,isset($w['update']['sys_consecutivos']));
        } else {
            same([['imp_valor'=>0],['imp_total'=>0]],array_slice($w['update']['impresos'],-2));
        }
    });
}

check('Anule denies linked orders; validatePermissionsAnule counts configured users', function ($f) {
    $r = new Request(['ppto'=>42,'tipo'=>9,'modulo'=>9,'status'=>9999]);
    $r->db->reads['sys_oc_ppto'] = [$f['link']];
    same(['res'=>'denied'],$r->run('Anule'));
    same(['res'=>'Error'],$r->run('validatePermissionsAnule'));
    $r->db->reads['sys_users u'] = [['id_users'=>46]];
    same(['res'=>'OK'],$r->run('validatePermissionsAnule'));
    $r->db->called('where_in','u.id_users',[1,46]);
    same([],$r->db->writes);
});

foreach ([0,88] as $pre) {
    check("Anule with id_preorden=$pre", function () use ($pre) {
        $r = new Request(['ppto'=>42,'tipo'=>9,'modulo'=>9,'status'=>9999]);
        $r->db->reads['ordenes'] = [['ord_id'=>71,'id_preorden'=>$pre]];
        $r->db->reads['impresos'] = [['est_id'=>5]];
        same(['res'=>'OK'],$r->run('Anule'));
        $w = $r->db->writes;
        same([['consecutivo'=>43]],$w['update']['sys_consecutivos']);
        $r->db->called('where','tipo','anulacion_ppto');
        $change = $w['update']['impresos'][0];
        same(43,$change['consecutivo_anulacion']);
        same(9999,$change['est_id']);
        same(true,isset($change['fecha_anulacion']));
        same((bool)$pre,isset($w['update']['ordenes']));
        same((bool)$pre,isset($w['insert']['sys_historial_orden']));
        if ($pre) {
            same([['doc_id'=>null]],$w['update']['ordenes']);
            same([['ppto'=>null,'est_id'=>5,'anulado'=>1]],$w['update']['pre_orden_impreso']);
            $r->db->called('where','imp_id',71);
            has($w['insert']['sys_historial_orden'][0]['texto'],'Ana. Anulo el presupuesto N°42');
        }
    });
}

foreach (['Copy','replacePpto'] as $method) {
    check($method.' header, detail, order and relationships', function ($f) use ($method) {
        $r = new Request(['tipo'=>9,'ppto'=>42,'cliente'=>12,'total'=>11781]);
        $db = $r->db;
        $db->ids = [43,72];
        $db->reads['impresos'] = [$f['header'] + ['imp_id'=>42,'est_id'=>47,'num_impresiones'=>2,'fecha_anulacion'=>'2026-01-01','consecutivo_anulacion'=>4]];
        $db->reads['det_impresos'] = [$f['detail'] + ['dimp_id'=>70,'valor_asignado_oc'=>10000,'ordcos_id'=>501]];
        $db->reads['sys_oc_ppto'] = [$f['link']];
        $db->reads['sys_orden_costos'] = [$f['cost']];
        same(['res'=>'OK','id'=>43],$r->run($method));
        $w = $db->writes;
        $header = $w['insert']['impresos'][0];
        same([43,1,-1,0],[$header['imp_id'],$header['est_id'],$header['num_impresiones'],$header['cargado']]);
        same(false,array_key_exists('fecha_anulacion',$header));
        same(false,array_key_exists('consecutivo_anulacion',$header));
        same([['consecutivo'=>43]],$w['update']['sys_consecutivos']);
        has($db->queries[0],'where doc_id = 42 and tpo_doc = "impresos"');
        $detail = ['imp_id'=>43] + $f['detail'];
        if ($method === 'Copy') {
            same('Nota Duplicado del Presupuesto 42',$header['imp_observacion']);
            same([$detail],$w['batch']['det_impresos']);
            same(false,isset($w['update']['sys_oc_ppto']));
            same(true,$db->committed);
        } else {
            same(' Reemplazo del Presupuesto 42',$header['imp_observacion']);
            same([$detail + ['id_copy'=>70,'valor_asignado_oc'=>10000,'ordcos_id'=>501]],$w['insert']['det_impresos']);
            same([['id_ppto'=>43,'id_detalle_ppto'=>72]],$w['update']['sys_oc_ppto']);
            $db->called('where','id_detalle_ppto',70);
            same([['notas'=>0,'id_estado'=>27]],$w['update']['sys_orden_costos']);
        }
    });
}

foreach ([0,1] as $order) {
    check("PrintPpto and UpdatePrint order=$order", function ($f) use ($order) {
        $r = new Request(['tipo'=>9,'ppto'=>42,'status'=>5,'ord'=>$order,'ord_id'=>71]);
        $db = $r->db;
        $db->reads['impresos im'] = [$f['listing']];
        $db->reads['impresos'] = [['est_id'=>1,'num_impresiones'=>-1]];
        $db->reads['det_impresos d'] = [$f['detail'] + ['elemento'=>'Libro','concepto'=>'Diseño']];
        $db->reads['ordenes'] = [['ord_id'=>71,'num_impresiones'=>2,'ord_observacion'=>'Orden especial']];
        $db->reads['factura_presup fp'] = [['consecutivo'=>82]];
        $db->reads['sys_historial_orden'] = [['texto'=>'Historial especial']];
        $r->run('PrintPpto',42,9,$order);
        $html = renderPrint($db->views['V_Print']);
        foreach (['Libro','Papel','Mate','Prueba','$10.710'] as $text) has($html,$text);
        foreach (['DUPLICADO','ORDEN DE IMPRESO No. 71','Orden especial','Historial especial'] as $text) has($html,$text,(bool)$order);
        foreach (['ORIGINAL','PRESUPUESTO DE IMPRESO No. 42','FACTURA 82','IVA SPA 19%','$11.781'] as $text) has($html,$text,!$order);
        same([],$db->writes);
        same(null,$r->run('UpdatePrint'));
        same([['usr_mod'=>17,'num_impresiones'=>0,'est_id'=>5]],$db->writes['update']['impresos']);
        same($order ? [['num_impresiones'=>3]] : [],$db->writes['update']['ordenes'] ?? []);
    });
}
check('UpdatePrint increments counter without overwriting protected states', function () {
    foreach ([4,38,9999,47,7] as $state) {
        $r = new Request(['tipo'=>9,'ppto'=>42,'status'=>5,'ord'=>0]);
        $r->db->reads['impresos'] = [['est_id'=>$state,'num_impresiones'=>0]];
        $r->run('UpdatePrint');
        same([['usr_mod'=>17,'num_impresiones'=>1]],$r->db->writes['update']['impresos']);
    }
});

check('Support renders a scoped download and a single file picker', function () {
    $id = 42;
    $modulo = 9;
    $adjuntos = [(object)['nombre'=>'proof.txt','ppto'=>$id,'modulo'=>$modulo,'fecha'=>'2026-01-01']];
    ob_start();
    include BASEPATH.'views/Managerbudget/Ppto/V_Adjuntos.php';
    $adjuntos = ob_get_clean();
    ob_start();
    include BASEPATH.'views/Managerbudget/Ppto/V_Support.php';
    $html = ob_get_clean();
    has($html,'href="/Adjuntos/Support/9/42/proof.txt" download="proof.txt"');
    has($html,'limit: 1');
    has($html,'UpSupport(42,9)');
});

check('Support scopes attachments; UpSupport handles metadata and errors', function () {
    $r = new Request();
    $r->db->reads['sys_adjunto_ppto'] = [['nombre'=>'proof.pdf']];
    $r->run('Support',42,9);
    $r->db->called('where','modulo',9);
    $r->db->called('where','ppto',42);
    same('proof.pdf',$r->db->views['V_Adjuntos']['adjuntos'][0]->nombre);
    $_FILES['files'] = ['isComplete'=>false,'hasErrors'=>true,'errors'=>['size']];
    same(['res'=>['size']],$r->run('UpSupport',42,9));
    same([],$r->db->writes);
    $_FILES['files'] = ['isComplete'=>true,'data'=>['metas'=>[['name'=>'a.pdf'],['name'=>'b.pdf']]]];
    same(['res'=>'OK'],$r->run('UpSupport',42,9));
    same(10,Uploader::$options['limit']);
    same(10,Uploader::$options['maxSize']);
    has(Uploader::$options['uploadDir'],'/Adjuntos/Support/9/42/');
    $rows = $r->db->writes['insert']['sys_adjunto_ppto'];
    same(['a.pdf','b.pdf'],array_column($rows,'nombre'));
    same([9,9],array_column($rows,'modulo'));
    same([42,42],array_column($rows,'ppto'));
});
