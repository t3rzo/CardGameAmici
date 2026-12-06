extends SceneTree
func _initialize() -> void:
	call_deferred("capture")
func changed_pixels(before: Image, after: Image) -> int:
	before.convert(Image.FORMAT_RGBA8)
	after.convert(Image.FORMAT_RGBA8)
	var a := before.get_data()
	var b := after.get_data()
	var changed := 0
	for index in range(0,mini(a.size(),b.size()),4):
		if abs(int(a[index])-int(b[index]))>2 or abs(int(a[index+1])-int(b[index+1]))>2 or abs(int(a[index+2])-int(b[index+2]))>2: changed += 1
	return changed
func capture() -> void:
	var output := ProjectSettings.globalize_path("res://").path_join("../art/ugo-cesarini/higgsfield/live-review").simplify_path()
	DirAccess.make_dir_recursive_absolute(output)
	var cases := [
		["idle","normal",0,{}],
		["aura-proof","jackpot",1000,{}],
		["ugo-contact","normal",880,{"kind":"attack","side":"player","duration":1600}],
		["cesarini-contact","normal",2880,{"kind":"attack","side":"player","at":2000,"duration":1600}],
		["approach","normal",240,{"kind":"attack","side":"player","duration":1600}],
		["return","normal",1400,{"kind":"attack","side":"player","duration":1600}],
		["domain","domain",1600,{"kind":"domain","duration":2500}],
		["dice-positive","normal",1800,{"kind":"dice","duration":1600,"face":6,"opened":false}],
		["dice-negative","normal",1800,{"kind":"dice","duration":1600,"face":5,"opened":false}],
		["slot-pair","normal",3000,{"kind":"slot","duration":3000,"reels":[7,7,2],"result":"pair"}],
		["slot-miss","normal",3000,{"kind":"slot","duration":3000,"reels":[1,4,9],"result":"miss"}],
		["jackpot","jackpot",500,{"kind":"jackpot","duration":2000,"heal":80}],
		["regen","jackpot",180,{"kind":"regen","duration":250,"heal":20}],
		["ultima-heads","jackpot",600,{"kind":"coin","duration":450,"heads":true}],
		["ultima-tails","normal",600,{"kind":"coin","duration":450,"heads":false}],
		["rest","rest",500,{}],
		["defeat","normal",0,{}]]
	for viewport in [Vector2i(1280,720),Vector2i(390,480)]:
		root.size = viewport
		for item in cases:
			var scene = load("res://live/main.gd").new()
			root.add_child(scene)
			await process_frame
			scene.set_process(false)
			scene.session = "duo-review"
			var s := {"player":{"name":"Ugo e Cesarini","hp":100,"maxHp":200,"attack":50,"defense":30,"speed":60},"enemy":{"name":"Matteo Iazzetta","hp":200,"maxHp":260,"attack":61,"defense":30,"speed":44},"playerForm":"base","phase":item[1],"turn":3,"luck":65,"skill":{"name":"","cooldown":0},"nowMs":item[2],"paused":true,"outcome":"","cues":[]}
			if item[0]=="cesarini-contact":
				var primed: Dictionary = s.duplicate(true)
				primed.nowMs = 0
				primed.cues = [{"id":1,"kind":"attack","side":"player","at":0,"duration":1600}]
				scene.accept_packet({"protocol":1,"type":"snapshot","session":"duo-review","revision":1,"snapshot":primed})
			if not item[3].is_empty():
				var cue: Dictionary = item[3].duplicate(true)
				cue.id = 2
				if not cue.has("at"): cue.at = 0
				s.cues = [cue]
			if item[0]=="defeat":
				s.outcome = "defeat"
				s.player.hp = 0
			if not scene.accept_packet({"protocol":1,"type":"snapshot","session":"duo-review","revision":2,"snapshot":s}):
				push_error("Rejected fixture "+item[0]);quit(1);return
			if item[0]=="defeat": scene.fighters.player.sample_action("defeat",1000,1000)
			await process_frame
			await RenderingServer.frame_post_draw
			await RenderingServer.frame_post_draw
			var prefix := "desktop" if viewport.x>600 else "mobile"
			root.get_texture().get_image().save_png(output+"/"+prefix+"-"+item[0]+".png")
			print("DUO_CAPTURE "+prefix+"-"+item[0])
			if item[0]=="aura-proof" and viewport.x>600:
				var fx: Node2D = scene._duo_presentation
				fx.hide()
				await RenderingServer.frame_post_draw
				await RenderingServer.frame_post_draw
				var baseline: Image = root.get_texture().get_image()
				fx.show()
				for key in ["fx-aura-amber","fx-aura-ice"]:
					for name in fx._layers: fx._layers[name].visible = name==key
					await RenderingServer.frame_post_draw
					await RenderingServer.frame_post_draw
					var changed := changed_pixels(baseline,root.get_texture().get_image())
					if changed<25:
						push_error("Aura hidden behind backdrop: "+key);quit(1);return
					print("DUO_AURA_PROOF "+key+" pixels="+str(changed))
			scene.queue_free()
			await process_frame
	quit()
