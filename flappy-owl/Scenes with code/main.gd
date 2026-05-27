extends Node

@export var pipe_scene : PackedScene 

var game_running : bool
var game_over : bool
var scroll
var score
const SCROLL_SPEED : int = 4
var screen_size : Vector2i
var ground_height : int
var pipes : Array
const PIPE_DELAY : int = 100
const PIPE_RANGE : int = 200

# Called when the node enters the scene tree for the first time.
func _ready():
	screen_size = get_window().size
	ground_height = $Ground.get_node("Sprite2D").texture.get_height() #height of the ground
	new_game()
	
func new_game():
	#reser variablesbefore new game
	game_running = false
	game_over = false
	score = 0
	scroll = 0
	pipes.clear()
	generate_pipes() #starting pipes
	$Birdie.reset()
	
func _input(event):
	if game_over == false:
		if event is InputEventMouseButton:
			if event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
				if game_running == false:
					start_game()
				else:
					if $Birdie.flying:
						$Birdie.flap()
						check_top()

func start_game():
	game_running = true
	$Birdie.flying = true
	$Birdie.flap()
	#start pipe timer
	$PipeTimer.start()

# Called every frame. 'delta'is the elapsed time since the previous frame
func _process(delta):
	if game_running:
		scroll += SCROLL_SPEED
		#reset scroll
		if scroll >= screen_size.x:
			scroll = 0
		#move ground node
		$Ground.position.x = -scroll
		#move za pipes 
		for pipe in pipes:
			pipe.position.x -= SCROLL_SPEED

func _on_pipe_timer_timeout():
	generate_pipes()

func generate_pipes():
	var pipe = pipe_scene.instantiate()
	pipe.position.x = screen_size.x + PIPE_DELAY
	pipe.position.y = (screen_size.y - ground_height) / 2 + randi_range(-PIPE_RANGE, PIPE_RANGE)
	pipe.hit.connect(bird_hit)
	add_child(pipe)
	pipes.append(pipe)
	
func check_top():
	if $Birdie.position.y < 0:
		$Birdie.falling = true
		stop_game()

func stop_game():
	$PipeTimer.stop()
	$Birdie.flying = false
	game_running = false
	game_over = true
	
func bird_hit():
	$Birdie.falling = true
	stop_game()
