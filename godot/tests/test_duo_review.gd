extends RefCounted

func run(_tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var director = load("res://review/duo_director.gd").new()
	director.begin("attack", "ugo")
	director.advance(0.5)
	if director.pose().action != "run" or director.pose().travel <= 0:
		failures.append("Approach must use a moving stride, not a stationary run")
	director.paused = true
	var frozen: float = director.elapsed
	director.advance(0.2)
	if director.elapsed != frozen: failures.append("Pause must freeze movement, poses and FX")
	director.paused = false
	director.elapsed = 1.08
	var ugo: Dictionary = director.pose()
	director.begin("attack", "cesarini")
	director.elapsed = 1.08
	var cesarini: Dictionary = director.pose()
	if ugo.effect == cesarini.effect: failures.append("The two attacks need distinct impact effects")
	if ugo.action != "attack" or cesarini.action != "attack": failures.append("Contact must use the body attack, not locomotion")
	if absf(ugo.progress-18.0/23.0) > 0.001 or absf(cesarini.progress-6.0/23.0) > 0.001:
		failures.append("Each strike must align its own contact drawing with the impact clock")
	director.elapsed = director.duration
	if director.pose().travel != 0 or director.pose().action != "idle": failures.append("Attack must fully return to its home guard")
	director.begin("defeat", "ugo")
	director.elapsed = director.duration + 2
	if director.pose().action != "defeat" or director.pose().progress != 1: failures.append("Defeat must hold the final pose")
	director.begin("domain", "ugo")
	director.elapsed = 1.2
	if director.pose().travel != 0: failures.append("Passive activation must stay planted")
	director.begin("idle", "ugo")
	if director.pose().effect != "": failures.append("Idle must clear previous one-shot FX")
	var review = load("res://review/duo.tscn").instantiate()
	_tree.root.add_child(review)
	await _tree.process_frame
	for viewport in [Vector2(1280,720),Vector2(760,720),Vector2(390,844)]:
		review.size = viewport
		review._layout()
		var toolbar_end: float = review.toolbar.position.y+review._flow_height(review.toolbar,review.toolbar.size.x)
		if toolbar_end > review.actions.position.y:
			failures.append("Actor and action controls must never overlap")
		var actions_end: float = review.actions.position.y+review._flow_height(review.actions,review.actions.size.x)
		if actions_end > review.progress.position.y:
			failures.append("All action rows must remain visible above the timeline")
	review.select_actor("cesarini")
	review.play("attack")
	review.director.elapsed = 1.08
	review._process(0)
	if review.actors.cesarini.position.x <= review.homes.cesarini.x:
		failures.append("Cesarini must approach the separate enemy before his strike")
	if review.actors.ugo.position != review.homes.ugo or review.actors.ugo.scale.x <= 0 or review.actors.cesarini.scale.x <= 0:
		failures.append("Ugo and Cesarini must remain two allies of one card")
	review.director.elapsed = review.director.duration
	review._process(0)
	if review.actors.cesarini.position != review.homes.cesarini:
		failures.append("The sprite must return to its exact home baseline")
	review.play("attack")
	if review.selected != "ugo": failures.append("The same card's next normal attack must alternate to Ugo")
	review.play("domain")
	review.director.elapsed = 1.0
	review._process(0)
	if review.actors.ugo._kind != "domain" or review.actors.cesarini._kind != "domain":
		failures.append("One shared passive activation must animate both allied bodies")
	review.director.elapsed = 3.1
	review._process(0)
	if review.actors.ugo._kind != "idle" or review.actors.cesarini._kind != "idle":
		failures.append("Both allies must recover to breathing guard after the shared passive")
	review.play("defeat")
	review.director.elapsed = 3.0
	review._process(0)
	if review.actors.ugo._kind != "defeat" or review.actors.cesarini._kind != "defeat":
		failures.append("One defeated card must hold both bodies defeated")
	review.play("run")
	review.director.elapsed = 1.5
	review._process(0)
	if review.actors[review.selected].sprite.flip_h or review.actors[review.selected]._kind != "retreat":
		failures.append("The new backstep must keep guarding toward the opponent")
	review.queue_free()
	await _tree.process_frame
	return failures
