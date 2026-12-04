extends SceneTree
## Captures the actual live renderer with deterministic host snapshots.
func _initialize() -> void:
	call_deferred("capture")

func capture() -> void:
	root.size = Vector2i(1280,720)
	var s := {"player":{"name":"Michele Castaldo","hp":100,"maxHp":155,"attack":30,"defense":20,"speed":60},"enemy":{"name":"Matteo Iazzetta","hp":200,"maxHp":260,"attack":61,"defense":30,"speed":44},"playerForm":"base","phase":"normal","turn":3,"luck":0,"skill":{"name":"","cooldown":0},"nowMs":0,"paused":true,"outcome":"","cues":[]}
	var cases := [
		["idle","base","",0], ["approach","base","attack",230],
		["contact","base","attack",880], ["return","base","attack",1400],
		["il-terzo","base","attack",880], ["founder","base","founder",450],
		["awakening","charging","transformation",2500],
		["powered-idle","ssj3","",0], ["powered-contact","ssj3","attack",1290],
		["defeat","base","",0]]
	var revision := 0
	var output := ProjectSettings.globalize_path("res://").path_join("../art/michele-castaldo/higgsfield/live-review").simplify_path()
	DirAccess.make_dir_recursive_absolute(output)
	for item in cases:
		var scene = load("res://live/main.gd").new()
		root.add_child(scene)
		await process_frame
		scene.set_process(false)
		scene.session = "michele-review"
		revision += 1
		s.playerForm = item[1]
		s.nowMs = item[3]
		s.player.hp = 0 if item[0]=="defeat" else 1 if item[0]=="founder" else 100
		s.outcome = "defeat" if item[0]=="defeat" else ""
		s.cues = [] if item[2]=="" else [{"id":revision,"kind":item[2],"side":"player","at":0,"duration":5000 if item[2]=="transformation" else 900 if item[2]=="founder" else 1600}]
		if item[0]=="il-terzo": s.cues[0]["passive"] = "michele-il-terzo"
		# Each fixture is a separate host session; no stale prior action may persist.
		if not scene.accept_packet({"protocol":1,"type":"snapshot","session":"michele-review","revision":revision,"snapshot":s}):
			push_error("Rejected review fixture "+item[0])
			quit(1)
			return
		if item[0]=="defeat": scene.fighters.player.sample_action("defeat",1000,1000)
		await process_frame
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(output+"/"+item[0]+".png")
		print("LIVE_CAPTURE "+item[0])
		scene.queue_free()
		await process_frame
	quit()
