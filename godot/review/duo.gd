extends Control
## Local visual review; this scene never resolves combat or touches salvataggi.
const Director = preload("res://review/duo_director.gd")
const Fighter = preload("res://battle/fighter.tscn")
const GOLD := Color("efc37a")
const CYAN := Color("75dce8")
var director := Director.new()
var actors: Dictionary = {}
var metadata: Dictionary = {}
var selected := "ugo"
var _next_attacker := "ugo"
var effects := true
var reduced := false
var stage := Rect2()
var homes: Dictionary = {}
var backdrop: TextureRect
var title: Label
var subtitle: Label
var status: Label
var action_label: Label
var left_name: Label
var right_name: Label
var toolbar: HFlowContainer
var actions: HFlowContainer
var action_buttons: Dictionary = {}
var actor_buttons: Dictionary = {}
var progress: ProgressBar
var _shot := false
var _showcase_index := 0
const SHOWCASE := [["ugo","attack"],["cesarini","attack"],["ugo","domain"],["cesarini","domain"]]

func _ready() -> void:
	metadata = JSON.parse_string(FileAccess.get_file_as_string("res://assets/illustrated-duo/manifest.json"))
	backdrop = TextureRect.new()
	backdrop.texture = load("res://assets/battle/maps/foresta-normal.png")
	backdrop.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	backdrop.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	backdrop.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(backdrop)
	for actor in ["ugo","cesarini"]:
		var fighter = Fighter.instantiate()
		add_child(fighter)
		metadata.fighters[actor].locomotion = {"mode":"burst","color":"f3c96f" if actor == "ugo" else "86e4eb"}
		fighter.configure(metadata.fighters[actor])
		fighter.sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
		fighter.set_process(false)
		actors[actor] = fighter
	var enemy = Fighter.instantiate()
	add_child(enemy)
	var legacy: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	enemy.configure(legacy.fighters.matteo)
	enemy.set_process(false)
	actors.enemy = enemy
	title = _label("UGO & CESARINI",36,GOLD)
	subtitle = _label("GACHA AMICI  /  STUDIO DI COMBATTIMENTO",13,Color("9daeb8"))
	left_name = _label("UGO E CESARINI · UNA CARTA",22,GOLD)
	right_name = _label("MATTEO IAZZETTA",22,CYAN)
	right_name.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	action_label = _label("Due stili, la stessa intesa.",24,Color("f3ead9"))
	status = _label("Anteprima animazioni · controlla gesto, contatto e ritorno in guardia.",13,Color("9daeb8"))
	toolbar = HFlowContainer.new()
	toolbar.add_theme_constant_override("h_separation",8)
	toolbar.add_theme_constant_override("v_separation",8)
	add_child(toolbar)
	for actor in ["ugo","cesarini"]:
		var key: String = actor
		actor_buttons[actor] = _button(toolbar,"Corpo Ugo" if actor == "ugo" else "Corpo Cesarini",func(): select_actor(key))
	var pause_button := _button(toolbar,"Pausa",func():
		director.paused = not director.paused)
	pause_button.toggle_mode = true
	var speed_button := _button(toolbar,"0.5× / 1×",func():
		director.speed = 0.5 if director.speed == 1.0 else 1.0)
	speed_button.toggle_mode = true
	var effects_button := _button(toolbar,"Effetti",func(): effects = not effects)
	effects_button.toggle_mode = true
	effects_button.button_pressed = true
	var reduced_button := _button(toolbar,"FX ridotti",func(): reduced = not reduced)
	reduced_button.toggle_mode = true
	actions = HFlowContainer.new()
	actions.add_theme_constant_override("h_separation",8)
	actions.add_theme_constant_override("v_separation",8)
	add_child(actions)
	var labels := {"idle":"Guardia","attack":"Attacco","domain":"Passiva","hit":"Reazione","run":"Scatto e rientro","success":"Successo","failure":"Contraccolpo","defeat":"Sconfitta"}
	for action in ["idle","attack","domain","hit","run","success","failure","defeat"]:
		var key: String = action
		action_buttons[action] = _button(actions,labels[action],func(): play(key))
	progress = ProgressBar.new()
	progress.show_percentage = false
	progress.max_value = 1
	progress.mouse_filter = Control.MOUSE_FILTER_IGNORE
	progress.add_theme_stylebox_override("background",_panel(Color("23303a"),2))
	progress.add_theme_stylebox_override("fill",_panel(GOLD,2))
	add_child(progress)
	resized.connect(_layout)
	var overlay := Node2D.new()
	overlay.name = "Effects"
	add_child(overlay)
	overlay.draw.connect(_draw_effects.bind(overlay))
	select_actor("ugo")
	_layout()
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--actor="): select_actor(arg.trim_prefix("--actor="))
		if arg.begins_with("--action="): play(arg.trim_prefix("--action="))
	if OS.get_cmdline_user_args().has("--mobile"):
		get_window().content_scale_size = Vector2i(390,844)
		get_window().size = Vector2i(390,844)
	if OS.get_cmdline_user_args().has("--showcase"): play("attack")

func _label(text: String, font_size: int, color: Color) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_override("font",load("res://assets/battle/fonts/Anton-Regular.ttf"))
	label.add_theme_font_size_override("font_size",font_size)
	label.add_theme_color_override("font_color",color)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(label)
	return label

func _panel(color: Color, radius: int) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = color
	box.set_corner_radius_all(radius)
	box.content_margin_left = 18
	box.content_margin_right = 18
	box.content_margin_top = 8
	box.content_margin_bottom = 8
	return box

func _button(parent: Node, text: String, callback: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.custom_minimum_size = Vector2(94,44)
	button.add_theme_font_size_override("font_size",16)
	button.add_theme_color_override("font_color",Color("e6e6e0"))
	button.add_theme_stylebox_override("normal",_panel(Color("1c2934"),7))
	button.add_theme_stylebox_override("hover",_panel(Color("35495a"),7))
	button.add_theme_stylebox_override("pressed",_panel(Color("6d5837"),7))
	button.pressed.connect(callback)
	parent.add_child(button)
	return button

func select_actor(actor: String) -> void:
	selected = actor
	_next_attacker = actor
	for action in action_buttons:
		action_buttons[action].disabled = not metadata.fighters[selected].animations.has(action)
	for key in actor_buttons:
		actor_buttons[key].modulate = GOLD if key == actor else Color.WHITE
	play("idle")

func play(action: String) -> void:
	if action == "attack":
		selected = _next_attacker
		_next_attacker = "cesarini" if selected == "ugo" else "ugo"
		for key in actor_buttons:
			actor_buttons[key].modulate = GOLD if key == selected else Color.WHITE
	if not metadata.fighters[selected].animations.has(action): return
	director.begin(action,selected)
	action_label.text = ("UGO · PUGNO ESPLOSIVO" if selected == "ugo" else "CESARINI · PALMO DI PRECISIONE") if action == "attack" else {"idle":"Due stili, la stessa intesa.","domain":"LA FORTUNA PRENDE FORMA","hit":"Assorbire. Recuperare. Rispondere.","run":"Il passo segue lo spostamento.","success":"Un'intesa vincente.","failure":"Si torna in guardia.","defeat":"Anche la sconfitta ha un peso."}.get(action,action)
	queue_redraw()

func _flow_height(flow: HFlowContainer, width: float) -> float:
	var rows := 1
	var used := 0.0
	for button in flow.get_children():
		var child_width: float = button.get_combined_minimum_size().x
		if used > 0 and used+8+child_width > width:
			rows += 1
			used = child_width
		else: used += child_width+(8 if used > 0 else 0)
	return rows*44.0+(rows-1)*8.0

func _layout() -> void:
	var narrow := size.x < 760
	var gutter := 20.0 if narrow else 40.0
	subtitle.position = Vector2(gutter,18)
	title.position = Vector2(gutter,42)
	title.add_theme_font_size_override("font_size",28 if narrow else 36)
	var available := size.x-gutter*2
	var toolbar_height := _flow_height(toolbar,available)
	var actions_height := _flow_height(actions,available)
	var footer_height := 134.0+toolbar_height+actions_height
	stage = Rect2(gutter,108,size.x-gutter*2,maxf(190,size.y-108-footer_height))
	backdrop.position = stage.position
	backdrop.size = stage.size
	var baseline := stage.end.y-24
	homes = {"ugo":Vector2(stage.position.x+stage.size.x*0.18,baseline),"cesarini":Vector2(stage.position.x+stage.size.x*0.38,baseline),"enemy":Vector2(stage.position.x+stage.size.x*0.82,baseline)}
	for key in actors:
		actors[key].set_display_height(minf(stage.size.y*0.70,stage.size.x*0.29))
		actors[key].position = homes[key]
	left_name.position = stage.position+Vector2(18,12)
	right_name.position = Vector2(stage.position.x+stage.size.x*0.48,stage.position.y+12)
	right_name.size.x = stage.size.x*0.52-18
	left_name.add_theme_font_size_override("font_size",15 if narrow else 22)
	right_name.add_theme_font_size_override("font_size",15 if narrow else 22)
	action_label.position = Vector2(gutter,stage.end.y+18)
	action_label.add_theme_font_size_override("font_size",17 if narrow else 24)
	toolbar.position = Vector2(gutter,stage.end.y+58)
	toolbar.size.x = size.x-gutter*2
	actions.position = Vector2(gutter,stage.end.y+70+toolbar_height)
	actions.size.x = size.x-gutter*2
	progress.position = Vector2(gutter,size.y-42)
	progress.size = Vector2(size.x-gutter*2,3)
	status.position = Vector2(gutter,size.y-30)
	status.size.x = available
	status.clip_text = true
	status.add_theme_font_size_override("font_size",10 if narrow else 13)
	queue_redraw()

func _process(delta: float) -> void:
	if actors.is_empty(): return
	director.advance(delta)
	if OS.get_cmdline_user_args().has("--showcase") and director.elapsed > director.duration+0.25:
		_showcase_index = (_showcase_index+1)%SHOWCASE.size()
		select_actor(SHOWCASE[_showcase_index][0])
		play(SHOWCASE[_showcase_index][1])
	var pose: Dictionary = director.pose()
	progress.value = minf(1,director.elapsed/director.duration)
	for key in actors:
		var fighter = actors[key]
		fighter.position = homes[key]
		if key != selected:
			if key == "enemy" and director.action == "attack" and director.elapsed >= 1.08 and director.elapsed < 1.68:
				fighter.sample_action("hit",(director.elapsed-1.08)*1000,600)
			elif key != "enemy" and pose.action == "domain":
				fighter.sample_action("domain",minf(pose.progress,0.9999)*2000,2000)
			elif key != "enemy" and director.action == "defeat":
				fighter.play_action_at("defeat",pose.progress*1450)
			else: fighter.play_action_at("idle",director.elapsed*1000+600)
			continue
		var travel_distance: float = homes.enemy.x-homes[selected].x-minf(170,stage.size.x*0.14)
		fighter.position.x += pose.travel*travel_distance
		var shown: String = pose.action
		if shown == "run":
			var distance: float = (2-pose.travel)*travel_distance if pose.returning else pose.travel*travel_distance
			var returning: bool = pose.returning
			var journey := travel_distance
			if director.action == "run":
				# A stride preview also travels; no treadmill in combat presentation.
				var displacement: float = sin(pose.progress*PI)*travel_distance*0.40
				fighter.position.x += displacement
				returning = pose.progress > 0.5
				journey = travel_distance*0.40
				distance = journey*2-displacement if returning else displacement
			fighter.sample_locomotion(distance/absf(fighter.scale.x),journey/absf(fighter.scale.x),returning)
		elif shown == "idle": fighter.play_action_at("idle",director.elapsed*1000)
		elif shown == "defeat": fighter.play_action_at("defeat",pose.progress*1450)
		else: fighter.sample_action(shown,minf(pose.progress,0.9999)*2000,2000)
	queue_redraw()
	if not _shot and OS.get_cmdline_user_args().has("--capture") and director.elapsed >= 1.08:
		_shot = true
		director.paused = true
		_capture.call_deferred()

func _capture() -> void:
	await RenderingServer.frame_post_draw
	var filename := "godot-mobile.png" if OS.get_cmdline_user_args().has("--mobile") else "godot-%s-%s.png" % [selected,director.action]
	var path := ProjectSettings.globalize_path("res://").path_join("../art/higgsfield-duo/"+filename).simplify_path()
	var error := get_viewport().get_texture().get_image().save_png(path)
	print("Preview capture: ",path," / ",error_string(error))
	get_tree().quit()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO,size),Color("0c141e"))
	if stage.size == Vector2.ZERO: return
	# The stage image is a child; low-opacity UI overlays draw on a separate layer below.
	draw_style_box(_panel(Color("13232d"),10),Rect2(stage.position-Vector2(2,2),stage.size+Vector2(4,4)))
	if has_node("Effects"): get_node("Effects").queue_redraw()

func _draw_effects(overlay: Node2D) -> void:
	var pose: Dictionary = director.pose()
	if not effects or pose.effect == "" or pose.impact <= 0: return
	if director.action == "domain":
		for member in ["ugo","cesarini"]: _draw_member_effects(overlay,member,pose)
	else: _draw_member_effects(overlay,selected,pose)

func _draw_member_effects(overlay: Node2D, member: String, pose: Dictionary) -> void:
	var color: Color = GOLD if member == "ugo" else CYAN
	var direction := 1.0
	var actor_scale: float = absf(actors[member].scale.y)
	var origin: Vector2 = actors[member].position + Vector2(direction*100,-180)*actor_scale
	color.a = pose.impact*0.9
	if director.action == "attack":
		if member == "ugo":
			var count := 6 if reduced else 12
			for i in count:
				var vector := Vector2.from_angle(i*TAU/count)
				overlay.draw_line(origin+vector*14,origin+vector*(42 if reduced else 24+pose.impact*54),color,3,true)
			overlay.draw_arc(origin,32 if reduced else 28+pose.impact*22,0,TAU,48,color,2,true)
		else:
			for i in 3:
				overlay.draw_arc(origin+Vector2(direction*i*10,0),18+i*13,-PI*0.65 if direction > 0 else PI*0.35,PI*0.65 if direction > 0 else PI*1.65,32,color,3,true)
	else:
		var radius: float = 52.0 if reduced else 44.0+pose.impact*34
		if member == "ugo":
			overlay.draw_arc(origin,radius,0,TAU,64,color,2,true)
			for i in 3:
				var angle: float = i*TAU/3+(0 if reduced else director.elapsed*0.5)
				var p: Vector2 = origin+Vector2.from_angle(angle)*radius
				var die := Rect2(p-Vector2(11,11),Vector2(22,22))
				overlay.draw_rect(die,color,false,2)
				for dot in i+1: overlay.draw_circle(p+Vector2((dot-i/2.0)*5,0),2,color)
		else:
			# The palm seal is planar and directional; it never borrows the dice motif.
			for i in 3:
				overlay.draw_arc(origin,radius+i*10,PI*0.2,PI*1.8,48,color,2,true)
			for i in 5:
				var y := (i-2)*12.0
				overlay.draw_line(origin+Vector2(-28,y),origin+Vector2(28,y),color,1,true)
