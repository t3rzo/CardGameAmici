extends Control
## Isolated visual review. All displayed state is synthetic; no resolver or save access.
const INK := Color("101f2c")
const PANEL := Color("152c37")
const LINE := Color("466064")
const PAPER := Color("f5efda")
const MUTED := Color("b3c6c4")
const GOLD := Color("f1c866")
const CORAL := Color("ed7859")
const MINT := Color("8fddbb")
const BLUE := Color("8acfe7")
var root: Control
var state := "ready"
var zone := "foresta"
var output := ""
var capture_all := false
var compact := false
var reduced := false
var title_font: Font = preload("res://assets/battle/fonts/Anton-Regular.ttf")
var text_font: Font
var meta: Dictionary
var canvas: SubViewport

func _ready() -> void:
	var font := SystemFont.new()
	font.font_names = PackedStringArray(["Segoe UI", "Noto Sans"])
	text_font = font
	meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--output="): output = arg.trim_prefix("--output=")
		if arg == "--capture-all": capture_all = true
		if arg == "--compact": compact = true
	canvas = SubViewport.new()
	canvas.size = Vector2i(900,1600) if compact else Vector2i(1600,900)
	canvas.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(canvas)
	var screen := TextureRect.new()
	screen.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	screen.texture = canvas.get_texture()
	screen.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	screen.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(screen)
	# Forward pointer/keyboard input to the fixed-resolution review canvas.
	screen.gui_input.connect(func(event: InputEvent):
		if event is InputEventMouse:
			var forwarded := event.duplicate() as InputEventMouse
			var factor := minf(screen.size.x/canvas.size.x,screen.size.y/canvas.size.y)
			var origin := (screen.size-Vector2(canvas.size)*factor)/2
			forwarded.position = (event.position-origin)/factor
			canvas.push_input(forwarded,true)
		else: canvas.push_input(event,true))
	_build()
	get_viewport().size_changed.connect(_fit)
	if not output.is_empty(): _capture()

func _fit() -> void:
	root.scale = Vector2.ONE
	root.position = Vector2.ZERO

func _box(at: Rect2, fill: Color, border: Color = Color.TRANSPARENT, radius: int = 10) -> Panel:
	var panel := Panel.new()
	panel.position = at.position
	panel.size = at.size
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.border_color = border
	style.set_border_width_all(1)
	style.set_corner_radius_all(radius)
	panel.add_theme_stylebox_override("panel",style)
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(panel)
	return panel

func _label(words: String, at: Rect2, points: int = 20, color: Color = PAPER, display: bool = false, centered: bool = false) -> Label:
	var label := Label.new()
	label.text = words
	label.position = at.position
	label.size = at.size
	label.add_theme_font_override("font",title_font if display else text_font)
	label.add_theme_font_size_override("font_size",points)
	label.add_theme_color_override("font_color",color)
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	if centered: label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(label)
	return label

func _button(words: String, at: Rect2, callback: Callable, primary: bool = false) -> Button:
	var button := Button.new()
	button.text = words
	button.position = at.position
	button.size = at.size
	button.add_theme_font_override("font",title_font if primary else text_font)
	button.add_theme_font_size_override("font_size",30 if primary else 19)
	for kind in ["normal","hover","pressed","focus","disabled"]:
		var style := StyleBoxFlat.new()
		style.bg_color = CORAL if primary else PANEL
		if kind == "hover": style.bg_color = style.bg_color.lightened(0.12)
		if kind == "pressed": style.bg_color = style.bg_color.darkened(0.18)
		if kind == "disabled": style.bg_color = Color("30434b")
		style.border_color = PAPER if kind == "focus" else (Color("f3ab7d") if primary else LINE)
		style.set_border_width_all(2 if kind == "focus" else 1)
		style.set_corner_radius_all(8)
		button.add_theme_stylebox_override(kind,style)
	button.add_theme_color_override("font_color",INK if primary else PAPER)
	button.add_theme_color_override("font_hover_color",INK if primary else PAPER)
	button.add_theme_color_override("font_focus_color",INK if primary else PAPER)
	button.add_theme_color_override("font_disabled_color",MUTED)
	button.pressed.connect(callback)
	root.add_child(button)
	return button

func _texture(path: String, at: Rect2) -> TextureRect:
	var pic := TextureRect.new()
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.texture = load(path)
	if path.ends_with("matteo-card.jpg"):
		var crop := AtlasTexture.new()
		crop.atlas = pic.texture
		crop.region = Rect2(160,220,850,550)
		pic.texture = crop
	pic.position = at.position
	pic.size = at.size
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	pic.clip_contents = true
	pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(pic)
	return pic

func _hp(at: Rect2, amount: float, color: Color) -> void:
	_box(at,Color("091720"),LINE,5)
	_box(Rect2(at.position+Vector2(3,3),Vector2((at.size.x-6)*amount,at.size.y-6)),color,Color.TRANSPARENT,3)

func _change(next: String) -> void:
	state = next
	_build()

func _zone() -> void:
	zone = "citta" if zone == "foresta" else "foresta"
	_build()

func _turn_text() -> String:
	return {"enemy":"Turno 03 · Avversario", "passive":"Passiva in risoluzione", "transformation":"Trasformazione in corso", "loading":"Caricamento"}.get(state,"Turno 03 · Tocca a te")

func _build() -> void:
	if root != null:
		canvas.remove_child(root)
		root.queue_free()
	root = Control.new()
	root.size = Vector2(900,1600) if compact else Vector2(1600,900)
	canvas.add_child(root)
	if compact: _mobile()
	else: _desktop()
	_fit()

func _desktop() -> void:
	_box(Rect2(0,0,1600,900),INK,Color.TRANSPARENT,0)
	_texture("res://assets/battle/maps/"+zone+"-normal.png",Rect2(24,90,1552,598))
	_box(Rect2(24,90,1552,598),Color(0.04,0.09,0.12,0.18),LINE,12)
	_label("amici",Rect2(42,10,140,62),46,PAPER,true)
	_label("CARTE & LEGAMI",Rect2(178,25,190,28),14,MUTED)
	_label("Avventura  /  Scontro",Rect2(420,22,400,34),20,PAPER)
	_button("←  Preparazione",Rect2(1306,20,252,46),func():_change("preparation"))
	_label("Foresta di Marzabot" if zone == "foresta" else "Città di Sturna",Rect2(470,105,660,50),32,PAPER,true,true)
	_box(Rect2(678,165,244,42),INK,GOLD,20)
	_label(_turn_text(),Rect2(678,165,244,42),18,GOLD,false,true)
	_fighter("michele_ss3" if state=="transformation" else "michele_base",Vector2(575,640),265)
	_fighter("matteo",Vector2(1025,640),265)
	_label("Michele",Rect2(460,652,230,28),17,PAPER,false,true)
	_label("Matteo",Rect2(910,652,230,28),17,PAPER,false,true)
	_card(false,Vector2(48,116))
	_card(true,Vector2(1262,116))
	_box(Rect2(48,704,1504,112),PANEL,LINE,12)
	_label("Il Terzo si attiva." if state=="passive" else "Il prossimo colpo conta.",Rect2(76,716,560,30),24,PAPER,true)
	_label("Il Terzo · attivata  —  colpo potenziato +33%" if state=="passive" else "Il Terzo · 2/3 attacchi  —  prossimo colpo +33%",Rect2(76,754,660,32),19,MINT)
	_button("Passive",Rect2(828,726,150,66),func():_change("details"))
	var busy := state in ["enemy","loading","passive","transformation"]
	var attack := _button("IN RISOLUZIONE" if busy else "ATTACCA",Rect2(994,720,332,80),func():_change("passive"),true)
	attack.disabled = busy
	_button("Fuggi",Rect2(1342,726,182,66),func():_change("escape"))
	_label("Anteprima visiva · dati dimostrativi",Rect2(48,836,340,32),15,MUTED)
	var states := [["Scontro","ready"],["Passiva","passive"],["Vittoria","victory"],["Sconfitta","defeat"],["Pausa","pause"]]
	for i in states.size():
		var item: Array = states[i]
		_button(item[0],Rect2(590+i*150,836,138,36),func():_change(item[1]))
	_button("Scenario",Rect2(1352,836,200,36),_zone)
	_overlay(Vector2(1600,900))

func _card(enemy: bool, at: Vector2) -> void:
	var accent := CORAL if enemy else GOLD
	_box(Rect2(at,Vector2(290,510)),Color("102631"),accent,12)
	_texture("res://assets/battle/matteo-card.jpg" if enemy else "res://design/assets/michele-portrait.png",Rect2(at+Vector2(10,10),Vector2(270,174)))
	_box(Rect2(at+Vector2(20,150),Vector2(115,28)),INK,accent,4)
	_label("Avversario" if enemy else "La tua carta",Rect2(at+Vector2(28,150),Vector2(110,28)),14,accent)
	if not enemy:
		_box(Rect2(at+Vector2(166,150),Vector2(104,28)),INK,LINE,4)
		_label("◇ Comune",Rect2(at+Vector2(176,150),Vector2(94,28)),14,PAPER)
	_label("MATTEO" if enemy else "MICHELE",Rect2(at+Vector2(20,198),Vector2(250,40)),34,PAPER,true)
	_label("Iazzetta" if enemy else "Castaldo",Rect2(at+Vector2(20,236),Vector2(250,28)),22,MUTED)
	_label("HP",Rect2(at+Vector2(20,282),Vector2(40,26)),15,MUTED)
	_label("410 / 620" if enemy else "782 / 980",Rect2(at+Vector2(90,282),Vector2(180,26)),20,PAPER)
	_hp(Rect2(at+Vector2(20,316),Vector2(250,16)),0.66 if enemy else 0.80,CORAL if enemy else MINT)
	_label("ATK 148   DEF 92" if enemy else "ATK 186   DEF 124",Rect2(at+Vector2(20,346),Vector2(260,28)),18,PAPER)
	_box(Rect2(at+Vector2(20,390),Vector2(250,1)),LINE)
	if enemy:
		_label("Prossima risposta",Rect2(at+Vector2(20,410),Vector2(250,28)),19,PAPER,true)
		_label("Attacco normale",Rect2(at+Vector2(20,444),Vector2(250,28)),18,MUTED)
		_label("Nessuna passiva nemica",Rect2(at+Vector2(20,477),Vector2(250,22)),14,MUTED)
	else:
		_label("Il Terzo",Rect2(at+Vector2(20,410),Vector2(250,28)),21,GOLD,true)
		for i in 3:
			_box(Rect2(at+Vector2(20+i*81,448),Vector2(71,9)),GOLD if i<2 or state=="passive" else LINE,Color.TRANSPARENT,3)
		_label("Attivata · +33% danni" if state=="passive" else "2/3  ·  Prossimo colpo +33%",Rect2(at+Vector2(20,472),Vector2(260,24)),16,MINT)

func _fighter(key: String, at: Vector2, height: float) -> void:
	var fighter = load("res://battle/fighter.tscn").instantiate()
	root.add_child(fighter)
	fighter.configure(meta.fighters[key])
	fighter.position = at
	fighter.set_display_height(height)
	fighter.suspended = reduced or not output.is_empty()

func _mobile() -> void:
	_box(Rect2(0,0,900,1600),INK,Color.TRANSPARENT,0)
	_label("amici",Rect2(34,12,170,72),52,PAPER,true)
	_label("Foresta di Marzabot",Rect2(280,18,585,60),29,PAPER,true)
	_texture("res://assets/battle/maps/foresta-normal.png",Rect2(0,290,900,650))
	_box(Rect2(0,290,900,650),Color(0.03,0.08,0.1,0.12),Color.TRANSPARENT,0)
	for i in 2:
		var x := 24+i*438
		_box(Rect2(x,110,414,164),PANEL,LINE,10)
		_texture("res://design/assets/michele-portrait.png" if i==0 else "res://assets/battle/matteo-card.jpg",Rect2(x+12,122,88,88))
		_label("Michele" if i==0 else "Matteo",Rect2(x+114,118,286,40),30,PAPER,true)
		_label("782 / 980 HP" if i==0 else "410 / 620 HP",Rect2(x+114,162,286,36),23,PAPER)
		_hp(Rect2(x+16,230,382,18),0.8 if i==0 else 0.66,MINT if i==0 else CORAL)
	_box(Rect2(240,315,420,60),INK,GOLD,24)
	_label(_turn_text(),Rect2(240,315,420,60),26,GOLD,false,true)
	_fighter("michele_ss3" if state=="transformation" else "michele_base",Vector2(240,875),270)
	_fighter("matteo",Vector2(660,875),270)
	_box(Rect2(24,978,852,180),PANEL,LINE,12)
	_label("Il Terzo",Rect2(50,994,500,52),34,GOLD,true)
	_label("Attivata · colpo potenziato +33%" if state=="passive" else "2/3 attacchi · prossimo colpo +33%",Rect2(50,1054,800,50),27,MINT)
	var busy := state in ["enemy","loading","passive","transformation"]
	var attack := _button("IN RISOLUZIONE" if busy else "ATTACCA",Rect2(24,1190,852,112),func():_change("passive"),true)
	attack.disabled = busy
	_button("Passive",Rect2(24,1326,414,76),func():_change("details"))
	_button("Fuggi",Rect2(462,1326,414,76),func():_change("escape"))
	_label("Anteprima visiva · dati dimostrativi",Rect2(24,1460,852,56),23,MUTED,false,true)
	_button("Pausa",Rect2(24,1520,852,52),func():_change("pause"))
	_overlay(Vector2(900,1600))

func _overlay(view: Vector2) -> void:
	if state == "ready" or state == "enemy": return
	if state == "transformation":
		var banner_top := 400.0 if compact else 224.0
		_box(Rect2((view.x-620)/2,banner_top,620,110),INK,GOLD,10)
		_label("TRASFORMAZIONE",Rect2((view.x-620)/2,banner_top+8,620,50),34,GOLD,true,true)
		_label("Michele · Super Saiyan 3",Rect2((view.x-620)/2,banner_top+62,620,36),21,PAPER,false,true)
		return
	if state == "passive":
		var x := (view.x-620)/2
		var banner_top := 400.0 if compact else 224.0
		_box(Rect2(x,banner_top,620,110),INK,GOLD,10)
		_label("IL TERZO",Rect2(x+24,banner_top+8,572,50),34,GOLD,true,true)
		_label("Passiva attivata · colpo potenziato +33%",Rect2(x+24,banner_top+62,572,36),21,PAPER,false,true)
		return
	_box(Rect2(Vector2.ZERO,view),Color(0.025,0.05,0.07,0.84),Color.TRANSPARENT,0)
	var width := 680.0
	var left := (view.x-width)/2
	var top := (view.y-440)/2
	_box(Rect2(left,top,width,440),PANEL,GOLD,16)
	var headline: String = {"victory":"VITTORIA", "defeat":"SCONFITTA", "pause":"PAUSA", "details":"IL TERZO", "escape":"Lasciare lo scontro?", "loading":"L'arena si prepara", "preparation":"PRONTO ALLO SCONTRO"}.get(state,"SCONTRO")
	_label(headline,Rect2(left+30,top+28,width-60,76),50,CORAL if state=="defeat" else GOLD,true,true)
	var description: String = {
		"victory":"Gli Amici lasciano il segno.\nRicompense dimostrative · nessun accredito",
		"defeat":"Puoi cambiare carta o equipaggiamento.\nQui il tuo salvataggio non viene modificato.",
		"pause":"Prenditi il tuo tempo.\nRiprendi quando vuoi.",
		"details":"Ogni terzo attacco normale infligge +33% danni.\nLe passive si attivano automaticamente.",
		"escape":"La fuga può fallire.\nIn quel caso il nemico risponde.",
		"loading":"I comandi saranno disponibili\nquando lo scontro sarà pronto.",
		"preparation":"Michele Castaldo · Foresta di Marzabot\nCarta e statistiche di esempio."
	}.get(state,"")
	var copy := _label(description,Rect2(left+35,top+120,width-70,100),23,PAPER,false,true)
	copy.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if state=="victory":
		_label("+120 XP         +50 Fragment",Rect2(left+30,top+230,width-60,58),30,MINT,true,true)
	elif state=="pause":
		_button("Effetti: ridotti" if reduced else "Effetti: completi",Rect2(left+140,top+234,400,50),func(): reduced=not reduced; _build())
	_button("Riprendi" if state=="pause" else "Torna all'anteprima",Rect2(left+140,top+332,400,70),func():_change("ready"),true)

func _capture() -> void:
	var modes := ["ready","passive","victory","defeat","details","pause","loading","preparation","escape","enemy","transformation"] if capture_all else ["ready"]
	for mode in modes:
		_change(mode)
		await get_tree().process_frame
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		var path: String = output+"/"+("mobile-" if compact else "battle-")+mode+".png"
		var error := canvas.get_texture().get_image().save_png(path)
		if error != OK:
			push_error("Capture failed: "+path)
			get_tree().quit(1)
			return
		print("CAPTURE "+path)
	get_tree().quit()
