<?php
const BASEPATH = __DIR__ . '/../../../Erp/application/';
const OC_OLD = 500; // Synthetic boundary, not a production setting.
date_default_timezone_set('UTC');
foreach (explode(' ', 'ALERTIFY_CSS ALERTIFY_CSS2 SWEETALERT_CSS FILER_CSS DATATABLES_CSS SELECT2_CSS RANGOPICKER_CSS DATEPICKER_CSS TIMEPICKER_CSS ALERTIFY_JS SWEETALERT_JS FILER_JS DATATABLES_JS DATATABLES_JS_B SELECT2_JS MOMENT RANGOPICKER_JS BTN_DATATABLE_JS DATEPICKER_JS AUTO_NUMERIC TIMEPICKER_JS') as $asset) {
    define($asset, $asset);
}

function TeamOlimipica($id) { return false; }
function TeamOther($id) { return false; }
function base_url() { return '/'; }

#[AllowDynamicProperties]
class CI_Model {
    function __construct() {}
}
class CI_Controller extends CI_Model {}
class Uploader {
    static $options;
    function upload($files, $options) {
        self::$options = $options;
        return $files;
    }
}

require BASEPATH . 'core/VS_Controller.php';
require BASEPATH . 'core/VS_Model.php';
require BASEPATH . 'models/Managerbudget/M_Manager.php';
// Intercept only the direct third-party include; never instantiate the disk uploader.
$source = file_get_contents(BASEPATH . 'controllers/Managerbudget/C_Ppto.php');
$source = str_replace("require_once(dirname(__FILE__) . '/../../../dist/jQuery.filer/php/class.uploader.php');", '', $source);
eval('?>' . $source);

class Rows {
    private $rows;
    function __construct($rows) { $this->rows = array_map(fn($r) => (object)$r, $rows); }
    function result() { return $this->rows; }
    function row() { return $this->rows[0] ?? null; }
    function num_rows() { return count($this->rows); }
}

class Recorder {
    public $reads = [], $writes = [], $queries = [], $calls = [], $views = [], $get = [];
    public $ids = [], $fail = false, $committed = false;
    private $table;

    function __call($method, $args) {
        if (!in_array($method, ['select','from','where','where_in','like','or_like','join','limit','order_by','group_by','trans_begin','trans_rollback'])) {
            throw new LogicException($method);
        }
        if ($method === 'from') $this->table = trim($args[0]);
        $this->calls[] = [$method, ...$args];
        return $this;
    }
    function get($key = null) {
        if ($key !== null) return $this->get[$key] ?? null;
        $rows = $this->reads[$this->table] ?? [];
        return new Rows($rows instanceof Closure ? $rows() : $rows);
    }
    function post($key) { return $_POST[$key] ?? null; }
    function insert($table, $data) {
        if ($this->fail) return false;
        $this->writes['insert'][$table][] = (array)$data;
        return true;
    }
    function insert_batch($table, $rows) { $this->writes['batch'][$table] = $rows; }
    function insert_id() { return array_shift($this->ids); }
    function update($table, $data) {
        $this->writes['update'][$table][] = (array)$data;
        return true;
    }
    function delete($table) {
        $this->writes['delete'][] = $table;
        return true;
    }
    function query($sql) { $this->queries[] = $sql; return true; }
    function last_query() { return 'fixture'; }
    function trans_status() { return true; }
    function trans_commit() { $this->committed = true; }
    function model($path) {}
    function view($path, $data = [], $return = false) {
        $this->views[basename($path)] = $data;
        return $path;
    }
    function called(...$args) {
        same(true, in_array($args, $this->calls, true), json_encode($args));
    }
}

class Manager extends M_Manager {
    function ListMenu() { return []; }
}

class Request extends C_Ppto {
    public $locked = false;
    function __construct($post = []) {
        $_POST = $post;
        $this->M_Main = $this->M_Manager = new Manager();
        $this->session = $this->M_Manager->session = (object)['UserMedios'=>17,'IdUser'=>18,'IdRol'=>23,'NameUser'=>'Ana'];
        $this->input = $this->load = $this->M_Manager->input = $this->M_Manager->db = $this->db = new Recorder();
        $this->db->reads['sys_consecutivos'] = [['cons'=>43]];
    }
    function ValidateCredit($id_cliente, $ppto = false, $total = 0, $response = false, $oc = false) {
        return ['res'=>$this->locked ? 'LOCKED' : 'OK', 'msg'=>'credit'];
    }
    function run($method, ...$args) {
        ob_start();
        try {
            $this->$method(...$args);
            $body = ob_get_contents();
        } finally {
            ob_end_clean();
        }
        return $body === '' ? null : json_decode($body, true, 512, JSON_THROW_ON_ERROR);
    }
}

function same($expected, $actual, $label = '') {
    if ($actual !== $expected) {
        throw new RuntimeException("$label expected " . json_encode($expected) . ', got ' . json_encode($actual));
    }
}
function has($text, $fragment, $present = true) {
    same($present, strpos($text, $fragment) !== false, $fragment);
}
function renderPrint($data) {
    extract($data);
    ob_start();
    try {
        include BASEPATH . 'views/Managerbudget/Ppto/Impreso/V_Print.php';
        return ob_get_contents();
    } finally {
        ob_end_clean();
    }
}
