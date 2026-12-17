extends Control

var _zones: Dictionary = {}
var _textures: Dictionary = {}
var _current_key := ""

func _ready() -> void:
	var catalog: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/maps.json"))
	for zone in catalog.zones: _zones[zone.id] = zone

func has_zone(id: String) -> bool:
	return _zones.has(id)

## Cache textures on scene changes, not every animation snapshot.
func show_scene(zone_id: String, is_boss: bool, phase: String) -> bool:
	var zone: Dictionary = _zones.get(zone_id,_zones.foresta)
	var asset: Dictionary = zone.boss if is_boss and zone.has("boss") else zone.normal
	var key: String = "domain" if phase in ["domain","jackpot"] else asset.id
	if key == _current_key: return false
	# Keep only the active backdrop texture in VRAM so multi-zone sessions never leak old maps.
	_textures.clear()
	if key == "domain":
		var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
		var atlas := AtlasTexture.new()
		atlas.atlas = load(meta.arena.texture)
		var region: Array = meta.arena.domain
		atlas.region = Rect2(region[0],region[1],region[2],region[3])
		_textures[key] = atlas
	else:
		_textures[key] = load(asset.godotTexture)
	$Backdrop.texture = _textures[key]
	_current_key = key
	return true

## Preserve the stone floor as the focal point when a wide viewport crops the art.
func layout_stage(view: Vector2) -> float:
	var backdrop: TextureRect = $Backdrop
	var source: Vector2 = backdrop.texture.get_size() if backdrop.texture != null else Vector2(640,360)
	var displayed := source * maxf(view.x/source.x,view.y/source.y)
	var ground := minf(view.y*0.90,displayed.y*0.87)
	backdrop.stretch_mode = TextureRect.STRETCH_SCALE
	backdrop.size = displayed
	backdrop.position = Vector2((view.x-displayed.x)/2,ground-displayed.y*0.87)
	$Tint.size = view
	return ground
