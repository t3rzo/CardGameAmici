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
	var a: Dictionary = meta.fighters.ugo.duplicate(true)
	var b: Dictionary = meta.fighters.cesarini.duplicate(true)
	a.partner_spacing = 112.0
	a.contact_reach = 152.0
	a.attack_contact_progress = 0.5
	b.contact_reach = 198.0
	b.attack_contact_progress = 0.375
	var fighter = load("res://battle/fighter.tscn").instantiate()
	root.add_child(fighter)
	await process_frame
	fighter.configure(a)
	fighter.add_partner(b)
	check(is_equal_approx(fighter.sprite.position.x,112),"Original duo spacing follows body scale metadata")
	check(is_equal_approx(fighter.companion.position.x,-112),"Companion has its own separate slot")
	fighter.begin_attack()
	check(is_equal_approx(fighter.attack_reach(),152),"First actor uses its own strike reach")
	fighter.begin_attack()
	check(is_equal_approx(fighter.attack_reach(),198),"Second actor uses its own palm reach")
	check(fighter.has_method("attack_contact_progress"),"Each actor exposes the actual generated contact pose")
	if fighter.has_method("attack_contact_progress"):
		check(is_equal_approx(fighter.attack_contact_progress(),0.375),"Companion timing uses its own generated pose")
	fighter.position = Vector2(100,0)
	fighter.apply_travel(Vector2.ZERO,1)
	check(is_equal_approx(fighter.sprite.position.x+fighter.position.x,112),"Supporting actor stays home during the companion strike")
	check(is_equal_approx(fighter.companion.position.x,112),"Companion reaches the front slot")
	fighter.sample_action("defeat",999,1000)
	fighter.sample_action("defeat",1000,1000)
	check(fighter._kind=="defeat" and fighter.companion._kind=="defeat","Both defeat poses stay held at the final presentation sample")
	fighter.clear_partner()
	check(fighter.companion == null and fighter.sprite.position==Vector2.ZERO,"Leaving duo mode restores single actor origin")
	fighter.queue_free()
	await process_frame
	print("ORIGINAL_DUO_FIGHTER "+("FAIL" if failed else "PASS"))
	quit(1 if failed else 0)
