extends SceneTree
var failed := false
func check(value: bool, message: String) -> void:
	if not value:
		push_error(message)
		failed = true
func _initialize() -> void:
	call_deferred("run")
func run() -> void:
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	var presentation = load("res://battle/duo_presentation.gd").new()
	root.add_child(presentation)
	var fighter = load("res://battle/fighter.tscn").instantiate()
	root.add_child(fighter)
	await process_frame
	fighter.configure(meta.fighters.ugo)
	fighter.add_partner(meta.fighters.cesarini)
	var effects := {}
	for key in ["fx-aura-amber","fx-aura-ice","fx-fortune-link","fx-impact","fx-regen","fx-fracture"]:
		effects[key] = meta.effects.transformation_aura
	presentation.configure({"effects":effects})
	var s := {"phase":"normal","luck":30,"outcome":"","cues":[]}
	presentation.sample(s,0,fighter)
	check(presentation.active_effects.has("fx-aura-amber") and presentation.active_effects.has("fx-aura-ice"),"Each actor gets its own aura")
	s.cues = [{"id":1,"kind":"slot","at":0,"duration":3000,"reels":[7,7,-1]}]
	check(presentation.sample(s,2699,fighter).is_empty(),"Unrevealed slot does not invent an outcome")
	s.cues[0].result = "pair"
	var pose: Dictionary = presentation.sample(s,2700,fighter)
	check(pose.get("action")=="success","Resolved pair triggers each actor's distinct success clip")
	check(presentation.active_effects.has("fx-fortune-link"),"Resolved positive outcome displays linked fortune")
	presentation.sample(s,2700,fighter)
	check(presentation._events.size()==1,"Repeated snapshot retains one event")
	s.cues = [{"id":2,"kind":"coin","at":4000,"duration":450}]
	check(presentation.sample(s,4200,fighter).is_empty(),"Unknown coin outcome is not guessed")
	s.cues[0].heads = false
	pose = presentation.sample(s,4300,fighter)
	check(pose.get("action")=="failure" and presentation.active_effects.has("fx-fracture"),"Resolved tails uses failure and broken circuit")
	s.cues = [{"id":3,"kind":"regen","at":5000,"duration":250,"heal":20}]
	presentation.sample(s,5050,fighter)
	check(presentation.active_effects.has("fx-regen"),"Resolved healing uses its own generated effect")
	s.outcome = "defeat"
	check(presentation.sample(s,5100,fighter).is_empty() and presentation.active_effects.is_empty(),"Defeat stops aura and positive gestures")
	fighter.queue_free();presentation.queue_free();await process_frame
	print("ORIGINAL_DUO_FX "+("FAIL" if failed else "PASS"))
	quit(1 if failed else 0)
