extends "res://design/battle_preview.gd"
## Native design review only. No save, currency, RNG or combat mutations.
var section := "home"
var hub_tween: Tween

func _ready() -> void:
	var font := SystemFont.new()
	font.font_names = PackedStringArray(["Segoe UI", "Noto Sans"])
	text_font = font
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--output="): output = arg.trim_prefix("--output=")
		if arg == "--compact": compact = true
		if arg == "--reduced": reduced = true
	canvas = SubViewport.new()
	canvas.size = Vector2i(900,1600) if compact else Vector2i(1600,900)
	canvas.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(canvas)
	var screen := TextureRect.new()
	screen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	screen.texture = canvas.get_texture()
	screen.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	screen.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(screen)
	screen.gui_input.connect(func(event: InputEvent):
		if event is InputEventMouse:
			var forwarded := event.duplicate() as InputEventMouse
			var factor := minf(screen.size.x/canvas.size.x,screen.size.y/canvas.size.y)
			forwarded.position = (event.position-(screen.size-Vector2(canvas.size)*factor)/2)/factor
			canvas.push_input(forwarded,true)
		else: canvas.push_input(event,true))
	_build()
	if not output.is_empty(): _capture()

func _build() -> void:
	if hub_tween: hub_tween.kill()
	if root != null:
		canvas.remove_child(root)
		root.queue_free()
	root = Control.new()
	root.size = Vector2(canvas.size)
	canvas.add_child(root)
	var w := root.size.x
	_box(Rect2(Vector2.ZERO,root.size),INK,Color.TRANSPARENT,0)
	_label("amici",Rect2(40,12,200,86),64,PAPER,true)
	_label("Carte & legami",Rect2(220,36,240,40),20,MUTED)
	_button("Effetti ridotti" if reduced else "Effetti completi",Rect2(w-290,32,250,52),func(): reduced=not reduced; _build())
	if compact: _compact_home()
	else: _wide_home()
	_label("Anteprima visiva · salvataggio e saldo invariati",Rect2(40,root.size.y-44,w-80,30),18,MUTED)
	if section != "home": _sheet()
	var first := root.get_node_or_null("FirstAction") as Button
	if first and first.focus_mode != Control.FOCUS_NONE: first.grab_focus()

func _navigate(next: String) -> void:
	section = next
	_build()

func _nav_button(words: String, at: Rect2, next: String, primary := false) -> void:
	var button := _button(words,at,func(): _navigate(next),primary)
	if primary: button.name = "FirstAction"
	if primary and section != "home": button.grab_focus()
	button.mouse_entered.connect(func(): _emphasize(button,true))
	button.mouse_exited.connect(func(): _emphasize(button,false))
	button.focus_entered.connect(func(): _emphasize(button,true))
	button.focus_exited.connect(func(): _emphasize(button,false))

func _emphasize(button: Button, active: bool) -> void:
	if reduced: return
	button.pivot_offset = button.size/2
	var motion := button.create_tween()
	motion.tween_property(button,"scale",Vector2.ONE* (1.025 if active else 1.0),0.12)

func _texture(path: String, at: Rect2) -> TextureRect:
	if path != "res://design/assets/forest-illustrated.png": return super._texture(path,at)
	# Review-only raw image load keeps editor/import changes out of existing assets.
	var pic := TextureRect.new()
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.texture = ImageTexture.create_from_image(Image.load_from_file(ProjectSettings.globalize_path(path)))
	pic.position = at.position
	pic.size = at.size
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	pic.clip_contents = true
	pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(pic)
	return pic

func _wide_home() -> void:
	_label("Il tuo prossimo legame.",Rect2(44,118,900,96),68,PAPER,true)
	_label("Ritrova gli Amici. Porta la tua carta in battaglia.",Rect2(46,216,850,44),26,MUTED)
	# New Higgsfield illustrated plate; isolated from approved live battle maps.
	_texture("res://design/assets/forest-illustrated.png",Rect2(44,290,1010,472))
	_box(Rect2(44,290,1010,472),Color(0.03,0.08,0.12,0.62),LINE,4)
	_label("Foresta di Marzabot",Rect2(78,324,650,62),43,PAPER,true)
	_label("Un incontro alla volta.\nLe tue passive fanno la differenza.",Rect2(80,400,570,100),25,PAPER)
	_collectible(Rect2(723,344,276,342))
	_nav_button("Prepara lo scontro",Rect2(80,626,550,88),"preparation",true)
	_box(Rect2(1082,118,474,644),PANEL,LINE,4)
	_label("Il richiamo degli Amici",Rect2(1110,138,414,65),36,GOLD,true)
	_texture("res://assets/battle/ugo-card.jpg",Rect2(1110,222,414,224))
	_label("Evocazioni",Rect2(1110,464,414,52),32,PAPER,true)
	_label("x1  50 Fragment\nx10  500 Fragment",Rect2(1110,524,414,76),25,PAPER)
	_label("x10: almeno una carta Rara",Rect2(1110,606,414,36),20,MUTED)
	_nav_button("Esplora il banner",Rect2(1110,672,414,62),"banner")
	_nav_button("La tua collezione",Rect2(44,786,484,62),"collection")
	_nav_button("Equipaggiamento",Rect2(554,786,500,62),"equipment")
	_nav_button("Anteprima scontro",Rect2(1082,786,474,62),"battle")

func _compact_home() -> void:
	_label("Il tuo prossimo\nlegame.",Rect2(40,142,820,190),72,PAPER,true)
	_label("Ritrova gli Amici. Scendi in battaglia.",Rect2(42,342,816,50),28,MUTED)
	_texture("res://design/assets/forest-illustrated.png",Rect2(40,430,820,534))
	_box(Rect2(40,430,820,534),Color(0.03,0.08,0.12,0.60),LINE,4)
	_label("Foresta di\nMarzabot",Rect2(72,454,450,148),52,PAPER,true)
	_label("A turni.\nCon le tue passive.",Rect2(74,630,400,90),28,PAPER)
	_collectible(Rect2(554,480,260,322))
	_nav_button("Prepara lo scontro",Rect2(72,834,756,92),"preparation",true)
	_box(Rect2(40,994,820,264),PANEL,LINE,4)
	_texture("res://assets/battle/ugo-card.jpg",Rect2(62,1016,230,220))
	_label("Il richiamo\ndegli Amici",Rect2(318,1008,510,96),36,GOLD,true)
	_label("x1  50  /  x10  500 Fragment",Rect2(318,1116,510,46),23,PAPER)
	_nav_button("Esplora il banner",Rect2(318,1172,510,62),"banner")
	_nav_button("Collezione",Rect2(40,1290,396,80),"collection")
	_nav_button("Equipaggiamento",Rect2(462,1290,398,80),"equipment")
	_nav_button("Anteprima scontro",Rect2(40,1398,820,80),"battle")

func _collectible(at: Rect2) -> void:
	_box(at,INK,Color("adbfc3"),5)
	_texture("res://design/assets/michele-portrait.png",Rect2(at.position+Vector2(10,10),Vector2(at.size.x-20,at.size.y-100)))
	_label("Michele Castaldo",Rect2(at.position+Vector2(16,at.size.y-82),Vector2(at.size.x-32,38)),24,PAPER,true)
	_label("Comune",Rect2(at.position+Vector2(16,at.size.y-44),Vector2(at.size.x-32,30)),19,MUTED)

func _sheet() -> void:
	if section == "battle":
		get_tree().change_scene_to_file("res://design/battle_preview.tscn")
		return
	for child in root.get_children():
		if child is Button: child.focus_mode = Control.FOCUS_NONE
	var blocker := _box(Rect2(Vector2.ZERO,root.size),Color(0.025,0.05,0.07,0.94),Color.TRANSPARENT,0)
	blocker.mouse_filter = Control.MOUSE_FILTER_STOP
	var x := (root.size.x-740)/2
	var y := (root.size.y-500)/2
	_box(Rect2(x,y,740,500),PANEL,LINE,8)
	var title: String = {"collection":"La tua collezione","equipment":"Equipaggiamento","banner":"Il richiamo degli Amici","preparation":"Prepara lo scontro"}.get(section,"")
	_label(title,Rect2(x+36,y+24,668,80),43,GOLD,true)
	var copy: String = {
		"collection":"Le carte raccontano i tuoi legami.\nLa collezione completa sarà collegata nel prossimo lotto.",
		"equipment":"Scegli cosa portare nello scontro.\nGli oggetti del salvataggio restano invariati.",
		"banner":"x1: 50 Fragment · x10: 500 Fragment\nx10 garantisce almeno una carta Rara.\nLa vetrina non indica probabilità aumentate.\nQuesta anteprima non esegue evocazioni.",
		"preparation":"Michele Castaldo · Foresta di Marzabot\nAttacchi normali e passive automatiche.\nQui puoi esplorare il design dello scontro."
	}.get(section,"")
	_label(copy,Rect2(x+36,y+124,668,210),24,PAPER)
	_nav_button("Torna alla home",Rect2(x+36,y+380,320,74),"home",true)
	if section == "preparation": _nav_button("Vedi lo scontro",Rect2(x+380,y+380,324,74),"battle")

func _capture() -> void:
	for page in ["home","banner","preparation"]:
		_navigate(page)
		await get_tree().process_frame
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		var path: String = output+"/hub-"+("mobile-" if compact else "desktop-")+page+".png"
		if canvas.get_texture().get_image().save_png(path) != OK:
			push_error("Capture failed: "+path)
			get_tree().quit(1)
			return
		print("CAPTURE "+path)
	get_tree().quit()
