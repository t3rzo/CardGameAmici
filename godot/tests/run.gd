extends SceneTree

func _initialize() -> void:
	call_deferred("run_tests")

func run_tests() -> void:
	var args := OS.get_cmdline_user_args()
	var suite := "all"
	var index := args.find("--suite")
	if index >= 0 and index + 1 < args.size():
		suite = args[index + 1]
	var suites := ["shell", "rules", "presentation"] if suite == "all" else [suite]
	var failures: Array[String] = []
	for current in suites:
		var script = load("res://tests/test_%s.gd" % current)
		if script == null:
			failures.append("Missing test suite: " + current)
			continue
		var checks: Array[String] = await script.new().run(self)
		failures.append_array(checks)
		if checks.is_empty():
			print("PASS " + current)
	for failure in failures:
		printerr("FAIL " + failure)
	quit(0 if failures.is_empty() else 1)
