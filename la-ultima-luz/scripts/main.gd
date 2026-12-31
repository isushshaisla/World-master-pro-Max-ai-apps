extends Node2D

const PLAYER_RADIUS := 14.0
const SPARK_RADIUS := 9.0
const ENEMY_RADIUS := 16.0
const GATE_RADIUS := 32.0

var player := Vector2.ZERO
var player_velocity := Vector2.ZERO
var gate := Vector2.ZERO
var sparks: Array[Vector2] = []
var enemies: Array[Dictionary] = []
var collected := 0
var light := 100.0
var elapsed := 0.0
var state := "playing"
var message := ""
var message_timer := 0.0
var touch_direction := Vector2.ZERO
var camera_shake := 0.0
var particles: Array[Dictionary] = []
var pulse_time := 0.0
var stars: Array[Dictionary] = []
var is_touch_visible := false

@onready var font: Font = ThemeDB.fallback_font


func _ready() -> void:
	randomize()
	reset_game()


func reset_game() -> void:
	player = Vector2(160.0, 360.0)
	gate = Vector2(1120.0, 360.0)
	collected = 0
	light = 100.0
	elapsed = 0.0
	pulse_time = 0.0
	state = "title"
	message = "Encuentra las seis luces"
	message_timer = 3.0
	camera_shake = 0.0
	sparks.clear()
	enemies.clear()
	particles.clear()
	stars.clear()

	for i in range(100):
		stars.append({
			"position": Vector2(randf_range(0.0, 1280.0), randf_range(0.0, 720.0)),
			"phase": randf_range(0.0, TAU),
			"size": randf_range(0.5, 1.8),
		})

	var positions := [
		Vector2(330.0, 180.0),
		Vector2(500.0, 520.0),
		Vector2(650.0, 220.0),
		Vector2(790.0, 500.0),
		Vector2(940.0, 190.0),
		Vector2(1040.0, 520.0),
	]
	for position in positions:
		sparks.append(position)

	enemies.append({"position": Vector2(430.0, 360.0), "speed": 72.0, "phase": 0.0})
	enemies.append({"position": Vector2(720.0, 350.0), "speed": 84.0, "phase": 2.1})
	enemies.append({"position": Vector2(930.0, 390.0), "speed": 78.0, "phase": 4.2})
	queue_redraw()


func _process(delta: float) -> void:
	elapsed += delta
	pulse_time += delta

	if state == "title":
		if Input.is_action_just_pressed("ui_accept") or Input.is_key_pressed(KEY_R):
			state = "playing"
			message = "Encuentra las seis luces"
			message_timer = 3.0
		queue_redraw()
		return

	if state != "playing":
		if Input.is_action_just_pressed("ui_accept") or Input.is_key_pressed(KEY_R):
			reset_game()
		queue_redraw()
		return

	message_timer = maxf(message_timer - delta, 0.0)
	camera_shake = maxf(camera_shake - delta * 3.0, 0.0)

	var keyboard := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	var direction := keyboard
	if touch_direction.length_squared() > 0.0:
		direction = touch_direction
	if direction.length_squared() > 1.0:
		direction = direction.normalized()

	var target_velocity := direction * 220.0
	player_velocity = player_velocity.move_toward(target_velocity, delta * 900.0)
	player += player_velocity * delta

	var bounds := get_viewport_rect().size
	player.x = clampf(player.x, 45.0, bounds.x - 45.0)
	player.y = clampf(player.y, 45.0, bounds.y - 45.0)

	light -= delta * 1.15

	for i in range(sparks.size() - 1, -1, -1):
		var distance := player.distance_to(sparks[i])
		if distance < PLAYER_RADIUS + SPARK_RADIUS:
			spawn_burst(sparks[i], Color(1.0, 0.90, 0.48), 18)
			sparks.remove_at(i)
			collected += 1
			light = minf(light + 18.0, 100.0)
			camera_shake = 0.7
			message = "Luz recuperada"
			message_timer = 1.8

	for enemy in enemies:
		var enemy_position: Vector2 = enemy["position"]
		enemy["phase"] = float(enemy["phase"]) + delta
		var to_player := player - enemy_position
		var movement := Vector2.ZERO
		if to_player.length() < 300.0:
			movement = to_player.normalized() * float(enemy["speed"])
		else:
			movement = Vector2(cos(float(enemy["phase"]) * 0.75), sin(float(enemy["phase"]) * 0.65)) * float(enemy["speed"]) * 0.45
		enemy_position += movement * delta
		enemy["position"] = enemy_position

		if player.distance_to(enemy_position) < PLAYER_RADIUS + ENEMY_RADIUS:
			light -= delta * 21.0
			camera_shake = 1.0
			var push := (player - enemy_position).normalized()
			player += push * delta * 90.0
			if randf() < delta * 8.0:
				spawn_burst(player, Color(1.0, 0.28, 0.48), 2)

	for i in range(particles.size() - 1, -1, -1):
		var particle: Dictionary = particles[i]
		particle["position"] = Vector2(particle["position"]) + Vector2(particle["velocity"]) * delta
		particle["velocity"] = Vector2(particle["velocity"]) * pow(0.15, delta)
		particle["life"] = float(particle["life"]) - delta
		particles[i] = particle
		if float(particle["life"]) <= 0.0:
			particles.remove_at(i)

	if light <= 0.0:
		light = 0.0
		state = "lost"
		message = "La oscuridad te encontró"

	if collected == 6 and player.distance_to(gate) < GATE_RADIUS:
		state = "won"
		message = "La luz volvió"

	queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		get_tree().quit()

	if state == "title":
		if event is InputEventKey and event.pressed:
			state = "playing"
			message = "Encuentra las seis luces"
			message_timer = 3.0
		elif event is InputEventScreenTouch and event.pressed:
			state = "playing"
			message = "Encuentra las seis luces"
			message_timer = 3.0
		elif event is InputEventMouseButton and event.pressed:
			state = "playing"
			message = "Encuentra las seis luces"
			message_timer = 3.0
		return

	if state != "playing":
		return

	var size := get_viewport_rect().size
	if event is InputEventScreenTouch:
		if event.pressed:
			update_touch_direction(event.position, size)
		else:
			touch_direction = Vector2.ZERO
	elif event is InputEventScreenDrag:
		update_touch_direction(event.position, size)
	elif event is InputEventMouseButton and event.pressed:
		update_touch_direction(event.position, size)
	elif event is InputEventMouseButton and not event.pressed:
		touch_direction = Vector2.ZERO


func spawn_burst(position: Vector2, color: Color, amount: int) -> void:
	for i in range(amount):
		var angle := randf_range(0.0, TAU)
		var speed := randf_range(35.0, 150.0)
		particles.append({
			"position": position,
			"velocity": Vector2(cos(angle), sin(angle)) * speed,
			"life": randf_range(0.45, 1.25),
			"max_life": 1.25,
			"size": randf_range(2.0, 5.5),
			"color": color,
		})


func update_touch_direction(position: Vector2, size: Vector2) -> void:
	var center := Vector2(130.0, size.y - 130.0)
	if position.distance_to(center) > 130.0:
		touch_direction = Vector2.ZERO
		return
	var direction := position - center
	if direction.length() < 18.0:
		touch_direction = Vector2.ZERO
	else:
		touch_direction = direction.normalized()


func _draw() -> void:
	var size := get_viewport_rect().size
	var shake_offset := Vector2.ZERO
	if camera_shake > 0.0:
		shake_offset = Vector2(
			randf_range(-4.0, 4.0) * camera_shake,
			randf_range(-4.0, 4.0) * camera_shake
		)

	draw_rect(Rect2(Vector2.ZERO, size), Color(0.018, 0.025, 0.065))

	for star in stars:
		var star_position: Vector2 = star["position"]
		var alpha := 0.25 + (sin(pulse_time * 1.2 + float(star["phase"])) + 1.0) * 0.18
		draw_circle(star_position, float(star["size"]), Color(0.70, 0.86, 1.0, alpha))

	for x in range(0, int(size.x), 80):
		draw_line(Vector2(x, 0), Vector2(x, size.y), Color(0.09, 0.12, 0.22, 0.42), 1.0)
	for y in range(0, int(size.y), 80):
		draw_line(Vector2(0, y), Vector2(size.x, y), Color(0.09, 0.12, 0.22, 0.42), 1.0)

	draw_circle(player + shake_offset, 92.0 + sin(elapsed * 3.0) * 5.0, Color(0.18, 0.72, 1.0, 0.07))
	draw_circle(player + shake_offset, 55.0, Color(0.25, 0.82, 1.0, 0.12))

	for spark in sparks:
		var pulse := sin(elapsed * 5.0 + spark.x) * 4.0
		draw_circle(spark, 24.0 + pulse, Color(1.0, 0.88, 0.35, 0.10))
		draw_circle(spark, SPARK_RADIUS, Color(1.0, 0.92, 0.48))
		draw_circle(spark, 3.5, Color(1.0, 1.0, 0.90))

	draw_circle(gate, GATE_RADIUS + (8.0 if collected == 6 else 0.0), Color(0.20, 0.92, 0.80, 0.12))
	draw_circle(gate, GATE_RADIUS, Color(0.10, 0.58, 0.62, 0.35) if collected < 6 else Color(0.38, 1.0, 0.78, 0.72))
	draw_circle(gate, GATE_RADIUS - 10.0, Color(0.02, 0.16, 0.20) if collected < 6 else Color(0.10, 0.58, 0.52))

	for enemy in enemies:
		var enemy_position: Vector2 = enemy["position"] + shake_offset
		var phase: float = float(enemy["phase"])
		draw_circle(enemy_position, 31.0, Color(0.82, 0.12, 0.32, 0.08))
		draw_circle(enemy_position, ENEMY_RADIUS, Color(0.78, 0.12, 0.34))
		draw_circle(enemy_position + Vector2(cos(phase * 2.0) * 5.0, -5.0), 3.5, Color(1.0, 0.70, 0.76))
		draw_circle(enemy_position + Vector2(-cos(phase * 2.0) * 5.0, -5.0), 3.5, Color(1.0, 0.70, 0.76))

	draw_circle(player + shake_offset, PLAYER_RADIUS + 8.0, Color(0.30, 0.82, 1.0, 0.15))
	draw_circle(player + shake_offset, PLAYER_RADIUS, Color(0.55, 0.92, 1.0))
	draw_circle(player + Vector2(0.0, 3.0) + shake_offset, 5.0, Color(0.95, 1.0, 1.0))

	for particle in particles:
		var life: float = float(particle["life"])
		var max_life: float = float(particle["max_life"])
		var alpha := clampf(life / max_life, 0.0, 1.0)
		var particle_color: Color = particle["color"]
		particle_color.a = alpha
		draw_circle(Vector2(particle["position"]), float(particle["size"]) * alpha, particle_color)

	draw_hud()
	draw_touch_controls()

	if state == "title":
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.015, 0.025, 0.075, 0.82))
		draw_circle(Vector2(size.x * 0.5, size.y * 0.30), 78.0 + sin(pulse_time * 2.0) * 8.0, Color(0.30, 0.82, 1.0, 0.12))
		draw_circle(Vector2(size.x * 0.5, size.y * 0.30), 46.0, Color(0.55, 0.92, 1.0, 0.22))
		draw_circle(Vector2(size.x * 0.5, size.y * 0.30), 18.0, Color(1.0, 0.96, 0.70))
		var title := "LA ÚLTIMA LUZ"
		var title_size := 54
		var title_width := title.length() * title_size * 0.58
		draw_string(font, Vector2((size.x - title_width) * 0.5, size.y * 0.46), title, HORIZONTAL_ALIGNMENT_LEFT, -1.0, title_size, Color(0.82, 0.96, 1.0))
		var subtitle := "Encuentra los seis fragmentos y alcanza el portal"
		var subtitle_width := subtitle.length() * 18.0 * 0.55
		draw_string(font, Vector2((size.x - subtitle_width) * 0.5, size.y * 0.53), subtitle, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 18, Color(0.82, 0.88, 1.0))
		var controls := "WASD / FLECHAS para moverte  ·  R o ESPACIO para comenzar"
		var controls_width := controls.length() * 15.0 * 0.55
		draw_string(font, Vector2((size.x - controls_width) * 0.5, size.y * 0.61), controls, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 15, Color(0.62, 0.86, 0.92))
		var touch_hint := "En móvil: toca y arrastra desde el círculo inferior izquierdo"
		var touch_width := touch_hint.length() * 14.0 * 0.55
		draw_string(font, Vector2((size.x - touch_width) * 0.5, size.y * 0.68), touch_hint, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 14, Color(0.65, 0.76, 0.88))

	if state == "won" or state == "lost":
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.02, 0.03, 0.09, 0.78))
		var title := "LUZ RECUPERADA" if state == "won" else "LA ÚLTIMA LUZ SE APAGÓ"
		var title_size := 42
		var title_width := title.length() * title_size * 0.58
		draw_string(font, Vector2((size.x - title_width) * 0.5, size.y * 0.42), title, HORIZONTAL_ALIGNMENT_LEFT, -1.0, title_size, Color(0.74, 1.0, 0.94) if state == "won" else Color(1.0, 0.55, 0.70))
		var hint := "Pulsa R o ESPACIO para volver a empezar"
		var hint_width := hint.length() * 16.0 * 0.55
		draw_string(font, Vector2((size.x - hint_width) * 0.5, size.y * 0.50), hint, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 16, Color(0.88, 0.92, 1.0))


func draw_hud() -> void:
	var size := get_viewport_rect().size
	draw_rect(Rect2(24.0, 22.0, 280.0, 76.0), Color(0.04, 0.07, 0.16, 0.82))
	draw_string(font, Vector2(42.0, 48.0), "LUZ", HORIZONTAL_ALIGNMENT_LEFT, -1.0, 16, Color(0.74, 0.88, 1.0))
	draw_rect(Rect2(42.0, 58.0, 190.0, 12.0), Color(0.08, 0.12, 0.23))
	draw_rect(Rect2(42.0, 58.0, 190.0 * light / 100.0, 12.0), Color(0.45, 0.92, 1.0) if light > 35.0 else Color(1.0, 0.40, 0.50))

	draw_string(font, Vector2(42.0, 86.0), "Fragmentos: %d / 6" % collected, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 14, Color(1.0, 0.94, 0.66))

	draw_rect(Rect2(size.x - 220.0, 22.0, 196.0, 48.0), Color(0.04, 0.07, 0.16, 0.82))
	var time_text := "TIEMPO  %02d:%02d" % [int(elapsed) / 60, int(elapsed) % 60]
	draw_string(font, Vector2(size.x - 198.0, 52.0), time_text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 16, Color(0.82, 0.88, 1.0))

	if message_timer > 0.0:
		var text_width := message.length() * 18.0 * 0.55
		draw_rect(Rect2((size.x - text_width - 32.0) * 0.5, 94.0, text_width + 32.0, 42.0), Color(0.04, 0.08, 0.18, 0.90))
		draw_string(font, Vector2((size.x - text_width) * 0.5, 122.0), message, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 18, Color(1.0, 0.96, 0.72))


func draw_touch_controls() -> void:
	var size := get_viewport_rect().size
	var center := Vector2(130.0, size.y - 130.0)
	draw_circle(center, 92.0, Color(0.20, 0.28, 0.45, 0.18))
	draw_circle(center, 54.0, Color(0.28, 0.48, 0.68, 0.28))
	if touch_direction.length_squared() > 0.0:
		draw_circle(center + touch_direction * 38.0, 18.0, Color(0.65, 0.94, 1.0, 0.80))
	else:
		draw_circle(center, 18.0, Color(0.65, 0.94, 1.0, 0.50))
