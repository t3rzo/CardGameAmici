shader_type canvas_item;
varying vec4 vertex_color;
varying vec2 body_position;

void vertex() {
	vertex_color = COLOR;
	body_position = VERTEX;
}

void fragment() {
	vec4 tex = texture(TEXTURE,UV);
	// Brighten existing teal fabric, preserving the approved face and clothing.
	bool teal = tex.g > tex.r*1.35 && tex.b > tex.r*1.25 && tex.r < 0.22;
	if (teal && body_position.y < -210.0) tex.rgb = vec3(tex.r*0.8,min(tex.g*2.6,0.88),min(tex.b*2.3,0.92));
	// Only the small original rust stitch mark on the jacket becomes luminous.
	bool stitch_ink = body_position.x > -40.0 && body_position.x < 15.0 && body_position.y > -252.0 && body_position.y < -222.0 && tex.r > tex.g*1.4 && tex.b < tex.g*0.99 && tex.g > 0.02;
	if (stitch_ink) tex.rgb = vec3(0.22,0.90,0.94);
	COLOR = tex*vertex_color;
}
