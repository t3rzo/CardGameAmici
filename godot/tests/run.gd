extends SceneTree

class EngineErrors extends Logger:
	var messages: Array[String] = []
	var lock := Mutex.new()
	func _log_error(_function: String, file: String, line: int, code: String, rationale: String, _editor_notify: bool, error_type: int, _backtraces: Array[ScriptBacktrace]) -> void:
		if error_type == Logger.ERROR_TYPE_WARNING: return
		lock.lock()
		messages.append("%s:%d %s %s" % [file,line,code,rationale])
		lock.unlock()
	func snapshot() -> Array[String]:
		lock.lock()
		var result := messages.duplicate()
		lock.unlock()
		return result

var engine_errors := EngineErrors.new()

func _initialize() -> void:
	OS.add_logger(engine_errors)
	call_deferred("run_tests")

func run_tests() -> void:
	create_timer(20).timeout.connect(func():
		printerr("FAIL suite did not finish within20 seconds")
		quit(1))
	var args := OS.get_cmdline_user_args()
	if args.has("--force-error"): push_error("Intentional runner fault probe")
	var suite := "all"
	var index := args.find("--suite")
	if index >= 0 and index + 1 < args.size():
		suite = args[index + 1]
	var suites := ["shell", "rules", "presentation", "live", "choreography", "michele", "passive_sprite", "duo_review", "duo_live", "locomotion", "cast_live", "antonio_live", "marco_live"] if suite == "all" else [suite]
	var failures: Array[String] = []
	for current in suites:
		var script = load("res://tests/test_%s.gd" % current)
		if script == null or not script.can_instantiate():
			failures.append("Missing test suite: " + current)
			continue
		var checks: Array[String] = await script.new().run(self)
		failures.append_array(checks)
		if checks.is_empty() and engine_errors.snapshot().is_empty():
			print("PASS " + current)
	await process_frame
	failures.append_array(engine_errors.snapshot())
	for failure in failures:
		printerr("FAIL " + failure)
	quit(0 if failures.is_empty() else 1)
