extends "res://design/hub_preview.gd"
## Native fighter playback review. No combat logic, HP writes, rewards or saves.
const Body = preload("res://battle/fighter.tscn")
var bundle: Dictionary
var powered_form := false
var selected := "idle"
var large_body
var small_body
var cue_label: Label
var effect: Sprite2D
var effect_frames: Array[Texture2D] = []
var effect_origin := Vector2(256,256)
var review_time := 0.0
var capture_mode := false

func _build() -> void:
	var bundle_path := "res://assets/battle/michele-original-review/manifest.json" if OS.get_cmdline_user_args().has("--partial") else "res://assets/battle/michele-original/manifest.json"
	bundle = JSON.parse_string(FileAccess.get_file_as_string(bundle_path))
	if root != null:
		canvas.remove_child(root)
		root.queue_free()
	root = Control.new()
	root.size = Vector2(canvas.size)
	canvas.add_child(root)
	var w := root.size.x
	var h := root.size.y
	_box(Rect2(Vector2.ZERO,root.size),INK,Color.TRANSPARENT,0)
	_texture("res://design/assets/forest-illustrated.png",Rect2(24,104,w-48,h*.68))
	_box(Rect2(24,104,w-48,h*.68),Color(0.02,0.06,0.09,0.20),LINE,4)
	_label("MICHELE CASTALDO",Rect2(36,12,w-360,68),40,PAPER,true)
	_button("Risveglio" if powered_form else "Forma base",Rect2(w-300,26,264,52),func(): powered_form=not powered_form; _build())
	_label("Stesso corpo, stessi movimenti. Il potenziamento segue le passive.",Rect2(36,80,w-72,32),18,MUTED)
	var info: Dictionary = bundle.fighters.powered if powered_form else bundle.fighters.base
	large_body = Body.instantiate()
	root.add_child(large_body)
	large_body.configure(info)
	large_body.set_display_height(440 if compact else 400)
	large_body.position = Vector2(w*.36,h*.70)
	small_body = Body.instantiate()
	root.add_child(small_body)
	small_body.configure(info)
	small_body.set_display_height(128)
	small_body.position = Vector2(w*.78,h*.70)
	_label("Dettaglio",Rect2(w*.36-150,h*.71,300,40),23,PAPER,false,true)
	_label("Scala di gioco · 128 px",Rect2(w*.78-190,h*.71,380,40),21,PAPER,false,true)
	cue_label = _label("Idle",Rect2(36,h*.77,w-72,42),27,GOLD,true)
	var names := {"idle":"Idle","attack":"Attacco","hit":"Colpo subito","defeat":"Sconfitta","run":"Corsa","kamehameha":"Il Terzo","founder":"Fondatore","transformation":"Risveglio"}
	var columns := 3 if compact else 5
	var width := (w-72.0-(columns-1)*12)/columns
	var index := 0
	for key in names:
		if not info.animations.has(key): continue
		if powered_form and key == "transformation": continue
		var action: String = key
		_button(names[key],Rect2(36+(index%columns)*(width+12),h*.83+(index/columns)*64,width,52),func(): _play(action))
		index += 1
	_label("Revisione animazioni · nessuna modifica al salvataggio",Rect2(36,h-38,w-72,30),18,MUTED)
	effect = Sprite2D.new()
	effect.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	effect.centered = false
	effect.z_index = 2
	root.add_child(effect)
	_play("idle")

func _play(action: String) -> void:
	if action == "transformation" and powered_form:
		powered_form = false
		_build()
	selected = action
	review_time = 0
	large_body.play_action(action,{})
	small_body.play_action(action,{})
	cue_label.text = {"idle":"Idle","attack":"Attacco","hit":"Colpo subito","defeat":"Sconfitta","run":"Corsa","kamehameha":"Il Terzo","founder":"Fondatore","transformation":"Risveglio"}.get(action,action)
	effect_frames.clear()
	var key := "fx-pulse" if action=="kamehameha" else "fx-projectile" if action=="attack" and powered_form else "fx-aura" if action=="transformation" else ""
	if bundle.effects.has(key):
		var info: Dictionary = bundle.effects[key]
		var texture: Texture2D = load(info.texture)
		for frame in info.frames:
			var tile := AtlasTexture.new()
			tile.atlas = texture
			tile.region = Rect2(frame.region[0],frame.region[1],frame.region[2],frame.region[3])
			effect_frames.append(tile)
	effect.hide()

func _process(delta: float) -> void:
	if large_body == null or capture_mode: return
	review_time += minf(delta,.1)
	var info: Dictionary = bundle.fighters.powered if powered_form else bundle.fighters.base
	var animation: Dictionary = info.animations.get(selected,info.animations.idle)
	var duration: float = animation.frames.size()/float(animation.fps)
	_effect_at(clampf(review_time/maxf(duration,.01),0,1))
	if selected=="transformation" and review_time>=duration:
		powered_form = true
		_build()

func _effect_at(progress: float) -> void:
	if effect_frames.is_empty():
		effect.hide()
		return
	effect.texture = effect_frames[mini(int(progress*effect_frames.size()),effect_frames.size()-1)]
	effect.offset = -effect_origin
	effect.scale = large_body.scale*(.7 if selected=="kamehameha" else 1.0)
	effect.position = large_body.position+Vector2(152,-290)*large_body.scale
	if selected=="transformation": effect.position = large_body.position+Vector2(0,-240)*large_body.scale
	if selected=="attack": effect.position.x += smoothstep(.28,.81,progress)*260
	effect.visible = progress<.96

func _capture() -> void:
	capture_mode = true
	for form in [false,true]:
		powered_form = form
		_build()
		var info: Dictionary = bundle.fighters.powered if powered_form else bundle.fighters.base
		for action in ["idle","attack","hit","defeat","run","kamehameha","founder","transformation"]:
			if not info.animations.has(action) or (form and action=="transformation"): continue
			_play(action)
			var clip: Dictionary = info.animations[action]
			var duration: float = clip.frames.size()/float(clip.fps)*1000
			var progress := .96 if action=="defeat" else .6 if action=="hit" else .5
			large_body.sample_action(action,duration*progress,duration)
			small_body.sample_action(action,duration*progress,duration)
			_effect_at(progress)
			await get_tree().process_frame
			await RenderingServer.frame_post_draw
			await RenderingServer.frame_post_draw
			var path: String = output+"/"+("mobile-" if compact else "desktop-")+("powered-" if form else "base-")+action+".png"
			if canvas.get_texture().get_image().save_png(path) != OK:
				get_tree().quit(1)
				return
			print("CAPTURE "+path)
	get_tree().quit()
