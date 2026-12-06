extends SceneTree
var failures: Array[String] = []

func _initialize() -> void:
	call_deferred("verify")

func verify() -> void:
	var layer = load("res://battle/passive_fx.gd").new()
	root.add_child(layer)
	var events: Array = []
	for visual in ["surge","growth","siphon","ward","counter"]:
		events.append({"id":events.size()+1,"visual":visual,"passive_id":"resolved-event","at":100,"duration":900})
	layer.sample_events(events,550)
	if layer.samples.size() != 5: fail("All five passive visual families must sample")
	var saved = layer.samples.duplicate(true)
	layer.sample_events(JSON.parse_string(JSON.stringify(events)),550)
	if layer.samples != saved: fail("Real JSON number types must preserve valid passive events")
	layer.sample_events(events + events,550)
	if layer.samples != saved: fail("Repeated snapshot IDs must not restart or duplicate effects")
	layer.sample_events(events,550,true)
	if not layer.reduced_motion or layer.samples != saved: fail("Reduced motion preserves the same authoritative event")
	layer.sample_events(events,1000)
	if not layer.samples.is_empty(): fail("Effects expire at their finite encounter-clock deadline")
	layer.sample_events(events,99)
	if not layer.samples.is_empty(): fail("Future events must not display early")
	layer.sample_events([{"id":1,"visual":"unknown","passive_id":"x","at":0,"duration":900}],100)
	if not layer.samples.is_empty(): fail("Unknown presentation families must be ignored")
	layer.sample_events([{"id":1,"visual":"ward","passive_id":"x","at":0,"duration":100000}],100)
	if not layer.samples.is_empty(): fail("Unbounded effects must be ignored")
	layer.sample_events(events,NAN)
	if not layer.samples.is_empty(): fail("Invalid clocks must never reach drawing")
	await process_frame
	if not failures.is_empty():
		for message in failures: printerr("FAIL ",message)
		quit(1)
	else:
		print("PASS passive FX: five families, JSON numeric types, duplicate replay, pause-clock sampling, expiry, reduced motion and validation")
		quit(0)

func fail(message: String) -> void:
	failures.append(message)
