extends Control

## Preserve the stone floor as the focal point when a wide viewport crops the art.
func layout_stage(view: Vector2) -> float:
	var source := Vector2(1182,665)
	var displayed := source * maxf(view.x/source.x,view.y/source.y)
	var ground := minf(view.y*0.90,displayed.y*0.87)
	var backdrop: TextureRect = $Backdrop
	backdrop.stretch_mode = TextureRect.STRETCH_SCALE
	backdrop.size = displayed
	backdrop.position = Vector2((view.x-displayed.x)/2,ground-displayed.y*0.87)
	$Tint.size = view
	return ground
