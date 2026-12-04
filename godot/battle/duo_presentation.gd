extends Node2D
var active_effects: Array[String] = []
var _events: Dictionary = {}
var _frames: Dictionary = {}
var _layers: Dictionary = {}

func reset() -> void:
	_events.clear()
	active_effects.clear()
	for layer in _layers.values(): layer.hide()

func configure(info: Dictionary) -> void:
	for child in get_children():
		remove_child(child)
		child.queue_free()
	_frames.clear()
	_layers.clear()
	_events.clear()
	for name in info.get("effects",{}):
		var effect: Dictionary = info.effects[name]
		var texture: Texture2D = load(effect.texture)
		var frames: Array = []
		for frame in effect.frames:
			var atlas := AtlasTexture.new()
			atlas.atlas = texture
			atlas.region = Rect2(frame.region[0],frame.region[1],frame.region[2],frame.region[3])
			frames.append(atlas)
		_frames[name] = frames
		var layer := Sprite2D.new()
		layer.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
		layer.z_index = 0 if str(name).begins_with("fx-aura") else 2
		layer.hide()
		add_child(layer)
		_layers[name] = layer

func _paint(name: String, progress: float, point: Vector2, size: float, opacity: float) -> void:
	if not _frames.has(name) or _frames[name].is_empty(): return
	var layer: Sprite2D = _layers[name]
	var frames: Array = _frames[name]
	layer.texture = frames[clampi(int(progress*frames.size()),0,frames.size()-1)]
	layer.position = point
	layer.scale = Vector2.ONE*size
	layer.modulate.a = opacity
	layer.show()
	if not active_effects.has(name): active_effects.append(name)

func sample(snapshot: Dictionary, now: float, fighter: Node2D) -> Dictionary:
	active_effects.clear()
	for layer in _layers.values(): layer.hide()
	if snapshot.get("outcome","") != "": return {}
	var size: float = absf(fighter.scale.x)
	var point: Vector2 = to_local(fighter.sprite.global_position)
	var partner: Vector2 = to_local(fighter.companion.sprite.global_position) if fighter.companion != null else point
	var opacity: float = 0.16+clampf(float(snapshot.get("luck",0))/100.0,0,1)*0.1
	match str(snapshot.get("phase","normal")):
		"domain": opacity = 0.46
		"jackpot": opacity = 0.72
		"rest": opacity = 0.07
	_paint("fx-aura-amber",fposmod(now/3200.0,1),point+Vector2(0,-197)*size,size*1.05,opacity)
	_paint("fx-aura-ice",fposmod(now/3700.0+0.25,1),partner+Vector2(0,-197)*size,size*1.05,opacity)
	for cue in snapshot.get("cues",[]):
		if str(cue.kind) in ["dice","domain","slot","jackpot","coin","hit","crit","regen","death","pulse"]:
			# Same id is updated as hidden payload becomes visible; original at is
			# retained. No replay clock and no random/outcome calculation here.
			_events[cue.id] = cue.duplicate(true)
	for id in _events.keys():
		var event: Dictionary = _events[id]
		if now-float(event.at) > float(event.duration)+700: _events.erase(id)
	var pose := {}
	var center: Vector2 = (point+partner)*0.5+Vector2(0,-130)*size
	for entry in _events.values():
		var event: Dictionary = entry
		var elapsed: float = now-float(event.at)
		if elapsed < 0: continue
		var start: float = float(event.at)
		var duration := 650.0
		var action := ""
		var effect := ""
		match str(event.kind):
			"domain":
				action = "activate"
				duration = float(event.duration)
				effect = "fx-fortune-link"
			"dice":
				start += 1500
				if elapsed < 1500: continue
				action = "success" if int(event.get("face",1))%2==0 and not event.get("failedOpening",false) else "failure"
				effect = "fx-fortune-link" if action=="success" else "fx-fracture"
			"slot":
				start += 2700
				if elapsed < 2700 or not event.has("result"): continue
				action = "failure" if event.result=="miss" else "success"
				effect = "fx-fracture" if action=="failure" else "fx-fortune-link"
			"coin":
				start += 300
				if elapsed < 300 or not event.has("heads"): continue
				action = "success" if event.heads else "failure"
				effect = "fx-fortune-link" if event.heads else "fx-fracture"
			"jackpot":
				action = "success"
				effect = "fx-fortune-link"
				duration = minf(1200,float(event.duration))
			"hit","crit","pulse": effect = "fx-impact"
			"regen": effect = "fx-regen" if float(event.get("heal",0))>0 else ""
			"death": effect = "fx-fracture"
		var age: float = now-start
		if age < 0 or age >= duration: continue
		if effect != "":
			var footprint: float = 0.36 if effect=="fx-impact" else 0.8
			var fade: float = clampf((duration-age)/(duration*0.25),0,1)
			_paint(effect,age/duration,center,size*footprint,0.9*fade)
		if float(event.get("heal",0))>0 and event.kind!="regen":
			_paint("fx-regen",age/duration,center,size*0.9,0.65)
		if action!="" and (pose.is_empty() or start>=float(pose.at)):
			pose = {"id":event.id,"action":action,"at":start,"duration":duration}
	return pose
