extends SceneTree
## Read alpha boundaries; write atlas metadata without modifying generated pixels.

func _spans(image: Image, rows: bool, first: int = 0, last: int = -1) -> Array:
	var result: Array = []
	var start := -1
	var limit := image.get_height() if rows else image.get_width()
	var cross := image.get_width() if rows else image.get_height()
	if last >= 0: cross = last
	for position in limit:
		var filled := false
		for other in range(first, cross):
			var color := image.get_pixel(other, position) if rows else image.get_pixel(position, other)
			if color.a > 0.5:
				filled = true
				break
		if filled and start < 0: start = position
		if not filled and start >= 0:
			result.append([start, position])
			start = -1
	if start >= 0: result.append([start, limit])
	return result

func _initialize() -> void:
	var names := ["idle", "attack", "skill", "hit", "defeat"]
	var manifest := {"version": 2, "style_approved": "2026-10-31", "fighters": {}, "arena": {"texture": "res://assets/battle/arena-atlas.png", "normal": [0, 0, 1182, 665], "domain": [0, 665, 1182, 665]}}
	for fighter in ["ugo", "matteo"]:
		var path: String = "res://assets/battle/%s-fighter-8f.png" % fighter
		var image := Image.load_from_file(path)
		var bands := _spans(image, true)
		if bands.size() != 5:
			printerr("Expected exactly five separated animation rows: " + fighter)
			quit(1)
			return
		var animations: Dictionary = {}
		for row in 5:
			var band: Array = bands[row]
			var columns := _spans(image, false, band[0], band[1])
			if columns.size() != 8:
				printerr("Expected eight separated frames in %s row %s" % [fighter, row])
				quit(1)
				return
			var frames: Array = []
			for column in 8:
				var span: Array = columns[column]
				var top: int = band[1]
				var bottom: int = band[0]
				for y in range(band[0], band[1]):
					for x in range(span[0], span[1]):
						if image.get_pixel(x, y).a > 0.5:
							top = mini(top, y)
							bottom = maxi(bottom, y + 1)
				var pivot_x: float = (column + 0.5) * image.get_width() / 8.0
				frames.append({"region": [span[0], top, span[1] - span[0], bottom - top], "offset": [span[0] - pivot_x, top - band[1]]})
			animations[names[row]] = {"fps": 10 if row == 0 else 20 if row == 1 else 16, "loop": row == 0, "frames": frames}
		manifest.fighters[fighter] = {"texture": path, "base_height": bands[0][1] - bands[0][0], "animations": animations}
	var file := FileAccess.open("res://assets/battle/manifest.json", FileAccess.WRITE)
	file.store_string(JSON.stringify(manifest, "\t") + "\n")
	print("Atlas metadata: two fighters, five actions and eight separated frames per action")
	quit()
