extends Control

var _zones: Dictionary = {}
var _textures: Dictionary = {}
var _current_key := ""
var _domain_texture_path := ""
var _domain_region := Rect2()

func _ready() -> void:
	var catalog: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/maps.json"))
	for zone in catalog.zones: _zones[zone.id] = zone
	var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	if meta is Dictionary and meta.has("arena"):
		_domain_texture_path = str(meta.arena.get("texture", ""))
		var region: Array = meta.arena.get("domain", [0, 0, 1182, 665])
		_domain_region = Rect2(region[0], region[1], region[2], region[3])

func has_zone(id: String) -> bool:
	return _zones.has(id)

## Cache textures on scene changes, not every animation snapshot.
func show_scene(zone_id: String, is_boss: bool, phase: String) -> bool:
	var zone: Dictionary = _zones.get(zone_id,_zones.foresta)
	var asset: Dictionary = zone.boss if is_boss and zone.has("boss") else zone.normal
	var key: String = "domain" if phase in ["domain","jackpot"] else asset.id
	var atmo: Node2D = get_node_or_null("Atmosphere")
	if atmo != null:
		atmo.configure(str(zone.id), is_boss, phase)
	if key == _current_key: return false
	# Keep only the active backdrop texture in VRAM so multi-zone sessions never leak old maps.
	_textures.clear()
	if key == "domain":
		var atlas := AtlasTexture.new()
		atlas.atlas = load(_domain_texture_path)
		atlas.region = _domain_region
		_textures[key] = atlas
	else:
		_textures[key] = load(asset.godotTexture)
	$Backdrop.texture = _textures[key]
	_current_key = key
	return true

func set_atmosphere_state(reduced: bool, paused: bool) -> void:
	var atmo: Node2D = get_node_or_null("Atmosphere")
	if atmo != null:
		atmo.reduced_effects = reduced
		atmo.suspended = paused

## Preserve the stone floor as the focal point while lifting fighters clear of the slim RPG deck.
func layout_stage(view: Vector2) -> float:
	var backdrop: TextureRect = $Backdrop
	var source: Vector2 = backdrop.texture.get_size() if backdrop.texture != null else Vector2(640,360)
	var displayed := source * maxf(view.x/source.x,view.y/source.y)
	var ground := minf(view.y*0.855,displayed.y*0.87)
	backdrop.stretch_mode = TextureRect.STRETCH_SCALE
	backdrop.size = displayed
	backdrop.position = Vector2((view.x-displayed.x)/2,ground-displayed.y*0.87)
	$Tint.size = view
	var atmo: Node2D = get_node_or_null("Atmosphere")
	if atmo != null:
		atmo.set_stage_metrics(view, ground)
	return ground
