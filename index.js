<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hours.es 3D Office</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.jsdelivr.net/npm/three@0.132.2/build/three.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/three@0.132.2/examples/js/controls/OrbitControls.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/three@0.132.2/examples/js/loaders/GLTFLoader.js"></script>
    <style>
        body {
            margin: 0;
            overflow: hidden;
            font-family: 'Inter', sans-serif;
        }
        #canvas {
            display: block;
        }
        .speech-bubble {
            position: absolute;
            background: white;
            border-radius: 1rem;
            padding: 0.5rem 1rem;
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));
            max-width: 200px;
            transform: translate(-50%, -100%);
            opacity: 0;
            transition: opacity 0.3s, transform 0.3s;
            pointer-events: none;
        }
        .speech-bubble:after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 50%;
            width: 0;
            height: 0;
            border: 10px solid transparent;
            border-top-color: white;
            border-bottom: 0;
            margin-left: -10px;
            margin-bottom: -10px;
        }
        .speech-bubble.visible {
            opacity: 1;
            transform: translate(-50%, calc(-100% - 10px));
        }
        .department-label {
            position: absolute;
            background: rgba(255,255,255,0.9);
            border-radius: 0.5rem;
            padding: 0.25rem 0.5rem;
            font-size: 0.875rem;
            font-weight: 600;
            transform: translate(-50%, 0);
            pointer-events: none;
            white-space: nowrap;
        }
        .debug-panel {
            position: absolute;
            top: 1rem;
            right: 1rem;
            background: rgba(0,0,0,0.7);
            color: white;
            padding: 0.5rem 1rem;
            border-radius: 0.5rem;
            font-family: monospace;
            font-size: 0.875rem;
        }
    </style>
</head>
<body class="bg-gray-100">
    <div id="app" class="relative w-full h-screen">
        <!-- Brand logo -->
        <div class="absolute top-4 left-4 z-10">
            <div class="bg-white/90 backdrop-blur-sm rounded-lg px-4 py-2 shadow-md">
                <h1 class="text-xl font-bold text-gray-800">Hours.es</h1>
            </div>
        </div>
        
        <!-- Debug panel (hidden by default) -->
        <div id="debug-panel" class="debug-panel hidden">
            <div>FPS: <span id="fps-counter">0</span></div>
            <div>Objects: <span id="object-counter">0</span></div>
            <div>Triangles: <span id="triangle-counter">0</span></div>
            <div class="mt-2">
                <button id="toggle-wireframe" class="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs">Toggle Wireframe</button>
            </div>
        </div>
        
        <!-- Canvas for Three.js -->
        <canvas id="canvas"></canvas>
        
        <!-- Loading overlay -->
        <div id="loading-overlay" class="absolute inset-0 bg-gray-900 flex flex-col items-center justify-center transition-opacity duration-300">
            <div class="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500 mb-4"></div>
            <p class="text-white text-lg">Loading office scene...</p>
            <p id="loading-progress" class="text-gray-400 mt-2">0%</p>
        </div>
        
        <!-- Container for speech bubbles -->
        <div id="speech-bubbles"></div>
        
        <!-- Container for department labels -->
        <div id="department-labels"></div>
    </div>

    <script>
        // Main application class
        class OfficeScene {
            constructor() {
                // Scene setup
                this.scene = new THREE.Scene();
                this.scene.background = new THREE.Color(0xf0f0f0);
                
                // Camera setup
                this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
                this.camera.position.set(10, 15, 10);
                this.camera.lookAt(0, 0, 0);
                
                // Renderer setup
                this.renderer = new THREE.WebGLRenderer({
                    canvas: document.getElementById('canvas'),
                    antialias: true,
                    powerPreference: "high-performance"
                });
                this.renderer.setPixelRatio(window.devicePixelRatio);
                this.renderer.setSize(window.innerWidth, window.innerHeight);
                this.renderer.shadowMap.enabled = true;
                this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
                
                // Controls
                this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
                this.controls.enableDamping = true;
                this.controls.dampingFactor = 0.05;
                this.controls.minDistance = 5;
                this.controls.maxDistance = 30;
                this.controls.maxPolarAngle = Math.PI * 0.8;
                
                // Lighting
                this.setupLighting();
                
                // Office layout
                this.setupOffice();
                
                // Characters and roomba
                this.characters = [];
                this.roomba = null;
                
                // Animation mixer for characters
                this.mixer = null;
                
                // Clock for animations
                this.clock = new THREE.Clock();
                
                // Performance tracking
                this.lastTime = performance.now();
                this.fps = 0;
                this.frameCount = 0;
                this.fpsInterval = 1000 / 60;
                
                // Debug mode
                this.debugMode = false;
                
                // Load assets
                this.loadAssets();
                
                // Event listeners
                window.addEventListener('resize', this.onWindowResize.bind(this));
                document.getElementById('toggle-wireframe').addEventListener('click', this.toggleWireframe.bind(this));
                
                // Start animation loop
                this.animate();
            }
            
            setupLighting() {
                // Ambient light
                const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
                this.scene.add(ambientLight);
                
                // Directional light (sun)
                const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
                directionalLight.position.set(10, 20, 10);
                directionalLight.castShadow = true;
                directionalLight.shadow.mapSize.width = 2048;
                directionalLight.shadow.mapSize.height = 2048;
                directionalLight.shadow.camera.near = 0.5;
                directionalLight.shadow.camera.far = 50;
                directionalLight.shadow.camera.left = -20;
                directionalLight.shadow.camera.right = 20;
                directionalLight.shadow.camera.top = 20;
                directionalLight.shadow.camera.bottom = -20;
                this.scene.add(directionalLight);
                
                // Hemisphere light for more natural lighting
                const hemisphereLight = new THREE.HemisphereLight(0xffffbb, 0x080820, 0.3);
                this.scene.add(hemisphereLight);
            }
            
            setupOffice() {
                // Floor
                const floorGeometry = new THREE.PlaneGeometry(30, 20);
                const floorMaterial = new THREE.MeshStandardMaterial({
                    color: 0xdddddd,
                    roughness: 0.8,
                    metalness: 0.2
                });
                const floor = new THREE.Mesh(floorGeometry, floorMaterial);
                floor.rotation.x = -Math.PI / 2;
                floor.receiveShadow = true;
                this.scene.add(floor);
                
                // Walls
                const wallMaterial = new THREE.MeshStandardMaterial({
                    color: 0xf8f8f8,
                    roughness: 0.7
                });
                
                const wallThickness = 0.2;
                const wallHeight = 4;
                
                // Left wall
                const leftWall = new THREE.Mesh(
                    new THREE.BoxGeometry(wallThickness, wallHeight, 20),
                    wallMaterial
                );
                leftWall.position.set(-15, wallHeight/2, 0);
                leftWall.receiveShadow = true;
                this.scene.add(leftWall);
                
                // Right wall
                const rightWall = new THREE.Mesh(
                    new THREE.BoxGeometry(wallThickness, wallHeight, 20),
                    wallMaterial
                );
                rightWall.position.set(15, wallHeight/2, 0);
                rightWall.receiveShadow = true;
                this.scene.add(rightWall);
                
                // Back wall
                const backWall = new THREE.Mesh(
                    new THREE.BoxGeometry(30, wallHeight, wallThickness),
                    wallMaterial
                );
                backWall.position.set(0, wallHeight/2, -10);
                backWall.receiveShadow = true;
                this.scene.add(backWall);
                
                // Front wall (with opening)
                const frontWallLeft = new THREE.Mesh(
                    new THREE.BoxGeometry(10, wallHeight, wallThickness),
                    wallMaterial
                );
                frontWallLeft.position.set(-7.5, wallHeight/2, 10);
                frontWallLeft.receiveShadow = true;
                this.scene.add(frontWallLeft);
                
                const frontWallRight = new THREE.Mesh(
                    new THREE.BoxGeometry(10, wallHeight, wallThickness),
                    wallMaterial
                );
                frontWallRight.position.set(7.5, wallHeight/2, 10);
                frontWallRight.receiveShadow = true;
                this.scene.add(frontWallRight);
                
                // Windows
                const windowGeometry = new THREE.PlaneGeometry(5, 2);
                const windowMaterial = new THREE.MeshStandardMaterial({
                    color: 0xadd8e6,
                    transparent: true,
                    opacity: 0.7,
                    metalness: 0.3,
                    roughness: 0.1
                });
                
                const window1 = new THREE.Mesh(windowGeometry, windowMaterial);
                window1.position.set(-10, 2, 0);
                window1.rotation.y = Math.PI / 2;
                this.scene.add(window1);
                
                const window2 = new THREE.Mesh(windowGeometry, windowMaterial);
                window2.position.set(10, 2, 0);
                window2.rotation.y = -Math.PI / 2;
                this.scene.add(window2);
                
                // Departments setup
                this.departments = [
                    { id: 'engineering', name: 'Engineering', position: { x: -8, z: -5 }, color: 0x4f46e5 },
                    { id: 'design', name: 'Design', position: { x: 8, z: -5 }, color: 0x10b981 },
                    { id: 'sales', name: 'Sales', position: { x: -8, z: 5 }, color: 0xf59e0b },
                    { id: 'ops', name: 'Operations', position: { x: 8, z: 5 }, color: 0xef4444 }
                ];
                
                // Create tables for each department
                this.departments.forEach(dept => {
                    this.createDepartmentTable(dept);
                });
                
                // Add some plants
                this.addPlants();
                
                // Add some common area furniture
                this.addCommonFurniture();
            }
            
            createDepartmentTable(department) {
                // Table
                const tableGeometry = new THREE.BoxGeometry(4, 0.8, 2);
                const tableMaterial = new THREE.MeshStandardMaterial({
                    color: 0x5a3e36,
                    roughness: 0.7,
                    metalness: 0.1
                });
                const table = new THREE.Mesh(tableGeometry, tableMaterial);
                table.position.set(department.position.x, 0.4, department.position.z);
                table.castShadow = true;
                table.receiveShadow = true;
                this.scene.add(table);
                
                // Table legs
                const legGeometry = new THREE.BoxGeometry(0.2, 0.8, 0.2);
                const legPositions = [
                    { x: -1.8, z: -0.8 },
                    { x: 1.8, z: -0.8 },
                    { x: -1.8, z: 0.8 },
                    { x: 1.8, z: 0.8 }
                ];
                
                legPositions.forEach(pos => {
                    const leg = new THREE.Mesh(legGeometry, tableMaterial);
                    leg.position.set(
                        department.position.x + pos.x,
                        0.4,
                        department.position.z + pos.z
                    );
                    leg.castShadow = true;
                    this.scene.add(leg);
                });
                
                // Chairs
                const chairMaterial = new THREE.MeshStandardMaterial({
                    color: department.color,
                    roughness: 0.5
                });
                
                const chairPositions = [
                    { x: -1.8, z: -2.2, rotation: 0 },
                    { x: 1.8, z: -2.2, rotation: 0 },
                    { x: -2.8, z: -0.5, rotation: Math.PI/2 },
                    { x: 2.8, z: -0.5, rotation: -Math.PI/2 },
                    { x: -2.8, z: 0.5, rotation: Math.PI/2 },
                    { x: 2.8, z: 0.5, rotation: -Math.PI/2 },
                    { x: -1.8, z: 2.2, rotation: Math.PI },
                    { x: 1.8, z: 2.2, rotation: Math.PI }
                ];
                
                chairPositions.forEach(pos => {
                    const chairSeat = new THREE.Mesh(
                        new THREE.BoxGeometry(0.8, 0.2, 0.8),
                        chairMaterial
                    );
                    chairSeat.position.set(
                        department.position.x + pos.x,
                        0.5,
                        department.position.z + pos.z
                    );
                    chairSeat.rotation.y = pos.rotation;
                    chairSeat.castShadow = true;
                    this.scene.add(chairSeat);
                    
                    const chairBack = new THREE.Mesh(
                        new THREE.BoxGeometry(0.8, 0.8, 0.1),
                        chairMaterial
                    );
                    chairBack.position.set(
                        department.position.x + pos.x,
                        0.9,
                        department.position.z + pos.z + (Math.cos(pos.rotation) * 0.45)
                    );
                    chairBack.rotation.y = pos.rotation;
                    chairBack.castShadow = true;
                    this.scene.add(chairBack);
                });
                
                // Laptops on table
                const laptopGeometry = new THREE.BoxGeometry(0.6, 0.05, 0.4);
                const laptopMaterial = new THREE.MeshStandardMaterial({
                    color: 0x333333,
                    roughness: 0.3,
                    metalness: 0.8
                });
                
                const laptopPositions = [
                    { x: -1, z: -0.5, rotation: 0 },
                    { x: 1, z: -0.5, rotation: 0 },
                    { x: -1, z: 0.5, rotation: 0 },
                    { x: 1, z: 0.5, rotation: 0 }
                ];
                
                laptopPositions.forEach(pos => {
                    const laptop = new THREE.Mesh(laptopGeometry, laptopMaterial);
                    laptop.position.set(
                        department.position.x + pos.x,
                        0.8,
                        department.position.z + pos.z
                    );
                    laptop.rotation.y = pos.rotation;
                    laptop.castShadow = true;
                    this.scene.add(laptop);
                    
                    // Laptop screen
                    const screen = new THREE.Mesh(
                        new THREE.BoxGeometry(0.55, 0.3, 0.02),
                        new THREE.MeshStandardMaterial({
                            color: 0x000000,
                            roughness: 0.1,
                            metalness: 0.5
                        })
                    );
                    screen.position.set(
                        department.position.x + pos.x,
                        0.95,
                        department.position.z + pos.z - 0.15
                    );
                    screen.rotation.y = pos.rotation;
                    screen.rotation.x = -Math.PI / 4;
                    screen.castShadow = true;
                    this.scene.add(screen);
                });
                
                // Department label (3D)
                const labelGeometry = new THREE.PlaneGeometry(3, 0.5);
                const labelMaterial = new THREE.MeshStandardMaterial({
                    color: 0xffffff,
                    side: THREE.DoubleSide,
                    transparent: true,
                    opacity: 0.9
                });
                const label = new THREE.Mesh(labelGeometry, labelMaterial);
                label.position.set(
                    department.position.x,
                    1.2,
                    department.position.z
                );
                label.rotation.x = -Math.PI / 2;
                this.scene.add(label);
                
                // HTML label
                const labelElement = document.createElement('div');
                labelElement.className = 'department-label';
                labelElement.textContent = department.name;
                labelElement.style.color = `rgb(${Math.floor(department.color >> 16)}, ${Math.floor((department.color >> 8) & 0xff)}, ${Math.floor(department.color & 0xff)})`;
                document.getElementById('department-labels').appendChild(labelElement);
                
                department.labelElement = labelElement;
                department.label3D = label;
            }
            
            addPlants() {
                const plantMaterial = new THREE.MeshStandardMaterial({
                    color: 0x3a8b4e,
                    roughness: 0.9
                });
                
                const plantPositions = [
                    { x: -13, z: -8 },
                    { x: 13, z: -8 },
                    { x: -13, z: 8 },
                    { x: 13, z: 8 },
                    { x: 0, z: 8 }
                ];
                
                plantPositions.forEach(pos => {
                    // Plant pot
                    const potGeometry = new THREE.CylinderGeometry(0.3, 0.4, 0.5, 8);
                    const potMaterial = new THREE.MeshStandardMaterial({
                        color: 0x8b5a3a,
                        roughness: 0.6
                    });
                    const pot = new THREE.Mesh(potGeometry, potMaterial);
                    pot.position.set(pos.x, 0.25, pos.z);
                    pot.castShadow = true;
                    this.scene.add(pot);
                    
                    // Plant leaves
                    const leavesGeometry = new THREE.ConeGeometry(0.6, 1.2, 6);
                    const leaves = new THREE.Mesh(leavesGeometry, plantMaterial);
                    leaves.position.set(pos.x, 0.9, pos.z);
                    leaves.castShadow = true;
                    this.scene.add(leaves);
                });
            }
            
            addCommonFurniture() {
                // Coffee machine
                const coffeeMachine = new THREE.Mesh(
                    new THREE.BoxGeometry(0.8, 1, 0.6),
                    new THREE.MeshStandardMaterial({
                        color: 0xdddddd,
                        roughness: 0.3,
                        metalness: 0.7
                    })
                );
                coffeeMachine.position.set(0, 0.5, -8);
                coffeeMachine.castShadow = true;
                this.scene.add(coffeeMachine);
                
                // Coffee machine details
                const coffeeDetails = new THREE.Mesh(
                    new THREE.BoxGeometry(0.6, 0.4, 0.02),
                    new THREE.MeshStandardMaterial({
                        color: 0x111111,
                        roughness: 0.1,
                        metalness: 0.9
                    })
                );
                coffeeDetails.position.set(0, 0.9, -8.31);
                this.scene.add(coffeeDetails);
                
                // Water cooler
                const waterCoolerBase = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.4, 0.4, 0.8, 8),
                    new THREE.MeshStandardMaterial({
                        color: 0xffffff,
                        roughness: 0.2
                    })
                );
                waterCoolerBase.position.set(0, 0.4, 8);
                waterCoolerBase.castShadow = true;
                this.scene.add(waterCoolerBase);
                
                const waterCoolerTank = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.3, 0.3, 1.2, 8),
                    new THREE.MeshStandardMaterial({
                        color: 0xadd8e6,
                        roughness: 0.1,
                        metalness: 0.3,
                        transparent: true,
                        opacity: 0.7
                    })
                );
                waterCoolerTank.position.set(0, 1.2, 8);
                this.scene.add(waterCoolerTank);
                
                // Sofa in common area
                const sofaBase = new THREE.Mesh(
                    new THREE.BoxGeometry(3, 0.8, 1),
                    new THREE.MeshStandardMaterial({
                        color: 0x5a3e36,
                        roughness: 0.7
                    })
                );
                sofaBase.position.set(0, 0.4, 0);
                sofaBase.castShadow = true;
                sofaBase.receiveShadow = true;
                this.scene.add(sofaBase);
                
                const sofaCushion = new THREE.Mesh(
                    new THREE.BoxGeometry(3, 0.4, 1),
                    new THREE.MeshStandardMaterial({
                        color: 0x8b5a3a,
                        roughness: 0.8
                    })
                );
                sofaCushion.position.set(0, 0.8, 0);
                sofaCushion.castShadow = true;
                this.scene.add(sofaCushion);
                
                const sofaBack = new THREE.Mesh(
                    new THREE.BoxGeometry(3, 1, 0.2),
                    new THREE.MeshStandardMaterial({
                        color: 0x8b5a3a,
                        roughness: 0.8
                    })
                );
                sofaBack.position.set(0, 1.1, -0.5);
                sofaBack.castShadow = true;
                this.scene.add(sofaBack);
            }
            
            loadAssets() {
                // In a real implementation, we would load GLTF models for characters and roomba
                // For this demo, we'll create simple placeholder models
                
                // Create placeholder characters
                this.createPlaceholderCharacters();
                
                // Create placeholder roomba
                this.createPlaceholderRoomba();
                
                // Hide loading overlay after a short delay (simulating asset loading)
                setTimeout(() => {
                    document.getElementById('loading-overlay').style.opacity = '0';
                    setTimeout(() => {
                        document.getElementById('loading-overlay').style.display = 'none';
                    }, 300);
                }, 1500);
            }
            
            createPlaceholderCharacters() {
                // Simple placeholder characters for demo purposes
                const characterMaterial = new THREE.MeshStandardMaterial({
                    color: 0x888888,
                    roughness: 0.7
                });
                
                const headGeometry = new THREE.SphereGeometry(0.2, 16, 16);
                const bodyGeometry = new THREE.BoxGeometry(0.4, 0.6, 0.2);
                const limbGeometry = new THREE.BoxGeometry(0.1, 0.3, 0.1);
                
                this.departments.forEach((dept, index) => {
                    // Create 1-2 characters per department
                    const charCount = index % 2 === 0 ? 2 : 1;
                    
                    for (let i = 0; i < charCount; i++) {
                        const character = new THREE.Group();
                        
                        // Body
                        const body = new THREE.Mesh(bodyGeometry, characterMaterial);
                        body.position.y = 0.3;
                        body.castShadow = true;
                        character.add(body);
                        
                        // Head
                        const head = new THREE.Mesh(headGeometry, characterMaterial);
                        head.position.y = 0.7;
                        head.castShadow = true;
                        character.add(head);
                        
                        // Arms
                        const leftArm = new THREE.Mesh(limbGeometry, characterMaterial);
                        leftArm.position.set(-0.25, 0.3, 0);
                        leftArm.castShadow = true;
                        character.add(leftArm);
                        
                        const rightArm = new THREE.Mesh(limbGeometry, characterMaterial);
                        rightArm.position.set(0.25, 0.3, 0);
                        rightArm.castShadow = true;
                        character.add(rightArm);
                        
                        // Legs
                        const leftLeg = new THREE.Mesh(limbGeometry, characterMaterial);
                        leftLeg.position.set(-0.1, -0.15, 0);
                        leftLeg.castShadow = true;
                        character.add(leftLeg);
                        
                        const rightLeg = new THREE.Mesh(limbGeometry, characterMaterial);
                        rightLeg.position.set(0.1, -0.15, 0);
                        rightLeg.castShadow = true;
                        character.add(rightLeg);
                        
                        // Position character near their department table
                        const offsetX = (i === 0) ? -1 : 1;
                        const offsetZ = (i === 0) ? -1.5 : 1.5;
                        
                        character.position.set(
                            dept.position.x + offsetX,
                            0,
                            dept.position.z + offsetZ
                        );
                        
                        // Random rotation
                        character.rotation.y = Math.random() * Math.PI * 2;
                        
                        // Add to scene
                        this.scene.add(character);
                        
                        // Store character data
                        const charData = {
                            mesh: character,
                            department: dept.id,
                            target: null,
                            speed: 0.5 + Math.random() * 0.5,
                            idleTime: 0,
                            idleDuration: 5 + Math.random() * 10,
                            isIdle: true,
                            bubbleTime: 0,
                            bubbleDuration: 12 + Math.random() * 18,
                            bubbleElement: null
                        };
                        
                        this.characters.push(charData);
                    }
                });
            }
            
            createPlaceholderRoomba() {
                // Simple placeholder roomba for demo purposes
                const roombaBase = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.5, 0.5, 0.2, 16),
                    new THREE.MeshStandardMaterial({
                        color: 0x333333,
                        roughness: 0.5,
                        metalness: 0.3
                    })
                );
                roombaBase.rotation.x = Math.PI / 2;
                roombaBase.castShadow = true;
                
                const roombaTop = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16),
                    new THREE.MeshStandardMaterial({
                        color: 0x666666,
                        roughness: 0.4,
                        metalness: 0.5
                    })
                );
                roombaTop.position.y = 0.15;
                roombaTop.rotation.x = Math.PI / 2;
                
                const roomba = new THREE.Group();
                roomba.add(roombaBase);
                roomba.add(roombaTop);
                
                // Position at random starting point
                roomba.position.set(
                    -10 + Math.random() * 20,
                    0.1,
                    -8 + Math.random() * 16
                );
                
                this.scene.add(roomba);
                
                // Store roomba data
                this.roomba = {
                    mesh: roomba,
                    speed: 0.6,
                    waypoints: [
                        { x: -12, z: -7 },
                        { x: -12, z: 7 },
                        { x: 12, z: 7 },
                        { x: 12, z: -7 }
                    ],
                    currentWaypoint: 0,
                    rotation: 0
                };
            }
            
            onWindowResize() {
                this.camera.aspect = window.innerWidth / window.innerHeight;
                this.camera.updateProjectionMatrix();
                this.renderer.setSize(window.innerWidth, window.innerHeight);
                
                // Update department label positions
                this.updateLabelPositions();
            }
            
            updateLabelPositions() {
                this.departments.forEach(dept => {
                    if (dept.label3D && dept.labelElement) {
                        const vector = new THREE.Vector3(
                            dept.position.x,
                            1.2,
                            dept.position.z
                        );
                        
                        vector.project(this.camera);
                        
                        const x = (vector.x * 0.5 + 0.5) * window.innerWidth;
                        const y = (vector.y * -0.5 + 0.5) * window.innerHeight;
                        
                        dept.labelElement.style.left = `${x}px`;
                        dept.labelElement.style.top = `${y}px`;
                    }
                });
            }
            
            toggleWireframe() {
                this.debugMode = !this.debugMode;
                
                this.scene.traverse(child => {
                    if (child.isMesh) {
                        child.material.wireframe = this.debugMode;
                    }
                });
                
                document.getElementById('debug-panel').classList.toggle('hidden');
            }
            
            updateCharacters(deltaTime) {
                this.characters.forEach(character => {
                    if (character.isIdle) {
                        // Character is idling
                        character.idleTime += deltaTime;
                        
                        // Randomly show speech bubble
                        character.bubbleTime += deltaTime;
                        if (character.bubbleTime >= character.bubbleDuration) {
                            this.showSpeechBubble(character);
                            character.bubbleTime = 0;
                            character.bubbleDuration = 12 + Math.random() * 18;
                        }
                        
                        if (character.idleTime >= character.idleDuration) {
                            // Time to move
                            character.isIdle = false;
                            character.idleTime = 0;
                            character.idleDuration = 5 + Math.random() * 10;
                            
                            // Set new target (either department table or common area)
                            if (Math.random() > 0.7) {
                                // Go to common area
                                character.target = {
                                    x: -5 + Math.random() * 10,
                                    z: -3 + Math.random() * 6
                                };
                            } else {
                                // Go back to department table
                                const dept = this.departments.find(d => d.id === character.department);
                                character.target = {
                                    x: dept.position.x + (Math.random() * 2 - 1),
                                    z: dept.position.z + (Math.random() * 2 - 1)
                                };
                            }
                        }
                    } else {
                        // Character is moving toward target
                        const direction = new THREE.Vector3(
                            character.target.x - character.mesh.position.x,
                            0,
                            character.target.z - character.mesh.position.z
                        ).normalize();
                        
                        // Move character
                        character.mesh.position.x += direction.x * character.speed * deltaTime;
                        character.mesh.position.z += direction.z * character.speed * deltaTime;
                        
                        // Rotate character to face direction
                        character.mesh.rotation.y = Math.atan2(direction.x, direction.z);
                        
                        // Check if reached target
                        const distance = Math.sqrt(
                            Math.pow(character.target.x - character.mesh.position.x, 2) +
                            Math.pow(character.target.z - character.mesh.position.z, 2)
                        );
                        
                        if (distance < 0.2) {
                            // Reached target, go idle
                            character.isIdle = true;
                            character.target = null;
                        }
                    }
                });
            }
            
            updateRoomba(deltaTime) {
                const roomba = this.roomba;
                if (!roomba) return;
                
                const currentTarget = roomba.waypoints[roomba.currentWaypoint];
                const direction = new THREE.Vector3(
                    currentTarget.x - roomba.mesh.position.x,
                    0,
                    currentTarget.z - roomba.mesh.position.z
                ).normalize();
                
                // Move roomba
                roomba.mesh.position.x += direction.x * roomba.speed * deltaTime;
                roomba.mesh.position.z += direction.z * roomba.speed * deltaTime;
                
                // Rotate roomba to face direction
                roomba.mesh.rotation.y = Math.atan2(direction.x, direction.z);
                
                // Rotate top part for visual effect
                roomba.rotation += deltaTime * 10;
                roomba.mesh.children[1].rotation.z = roomba.rotation;
                
                // Check if reached waypoint
                const distance = Math.sqrt(
                    Math.pow(currentTarget.x - roomba.mesh.position.x, 2) +
                    Math.pow(currentTarget.z - roomba.mesh.position.z, 2)
                );
                
                if (distance < 0.5) {
                    // Move to next waypoint
                    roomba.currentWaypoint = (roomba.currentWaypoint + 1) % roomba.waypoints.length;
                }
                
                // Simple collision avoidance with characters
                this.characters.forEach(character => {
                    const charDistance = Math.sqrt(
                        Math.pow(character.mesh.position.x - roomba.mesh.position.x, 2) +
                        Math.pow(character.mesh.position.z - roomba.mesh.position.z, 2)
                    );
                    
                    if (charDistance < 1.5) {
                        // Steer away from character
                        const avoidDir = new THREE.Vector3(
                            roomba.mesh.position.x - character.mesh.position.x,
                            0,
                            roomba.mesh.position.z - character.mesh.position.z
                        ).normalize();
                        
                        roomba.mesh.position.x += avoidDir.x * roomba.speed * deltaTime * 0.5;
                        roomba.mesh.position.z += avoidDir.z * roomba.speed * deltaTime * 0.5;
                    }
                });
            }
            
            showSpeechBubble(character) {
                // Remove existing bubble if any
                if (character.bubbleElement) {
                    character.bubbleElement.remove();
                    character.bubbleElement = null;
                }
                
                // Get random phrase based on department
                const phrases = this.getDepartmentPhrases(character.department);
                const randomPhrase = phrases[Math.floor(Math.random() * phrases.length)];
                
                // Create bubble element
                const bubble = document.createElement('div');
                bubble.className = 'speech-bubble';
                bubble.textContent = randomPhrase;
                bubble.setAttribute('aria-live', 'polite');
                document.getElementById('speech-bubbles').appendChild(bubble);
                
                // Store reference
                character.bubbleElement = bubble;
                
                // Position bubble
                this.positionSpeechBubble(character);
                
                // Show bubble with animation
                setTimeout(() => {
                    bubble.classList.add('visible');
                }, 10);
                
                // Hide bubble after delay
                setTimeout(() => {
                    bubble.classList.remove('visible');
                    setTimeout(() => {
                        if (bubble.parentNode) {
                            bubble.remove();
                        }
                        character.bubbleElement = null;
                    }, 300);
                }, 3000);
            }
            
            positionSpeechBubble(character) {
                if (!character.bubbleElement) return;
                
                const bubble = character.bubbleElement;
                const headPosition = new THREE.Vector3(
                    character.mesh.position.x,
                    character.mesh.position.y + 1, // Above head
                    character.mesh.position.z
                );
                
                headPosition.project(this.camera);
                
                const x = (headPosition.x * 0.5 + 0.5) * window.innerWidth;
                const y = (headPosition.y * -0.5 + 0.5) * window.innerHeight;
                
                // Ensure bubble stays within viewport
                const bubbleWidth = bubble.offsetWidth;
                const bubbleHeight = bubble.offsetHeight;
                
                let adjustedX = x;
                let adjustedY = y;
                
                if (x - bubbleWidth/2 < 0) {
                    adjustedX = bubbleWidth/2;
                } else if (x + bubbleWidth/2 > window.innerWidth) {
                    adjustedX = window.innerWidth - bubbleWidth/2;
                }
                
                if (y - bubbleHeight < 0) {
                    adjustedY = bubbleHeight;
                }
                
                bubble.style.left = `${adjustedX}px`;
                bubble.style.top = `${adjustedY}px`;
            }
            
            getDepartmentPhrases(departmentId) {
                const phrases = {
                    engineering: [
                        "Just pushed a fix for that bug!",
                        "Need to refactor this code...",
                        "The tests are failing again!",
                        "Let's do a code review",
                        "Merge conflict detected",
                        "This API endpoint is slow"
                    ],
                    design: [
                        "The color palette needs work",
                        "Let's improve the UX flow",
                        "I'm working on new wireframes",
                        "The spacing feels off here",
                        "Need to update the style guide",
                        "This animation needs smoothing"
                    ],
                    sales: [
                        "The client wants a demo",
                        "Let's schedule a follow-up",
                        "This deal is almost closed!",
                        "Need to update the CRM",
                        "The proposal looks good",
                        "Customer onboarding at 2pm"
                    ],
                    ops: [
                        "Server maintenance tonight",
                        "Need to order more supplies",
                        "The budget needs reviewing",
                        "Let's plan the team event",
                        "Interview scheduled for 3pm",
                        "New hire starts next week"
                    ]
                };
                
                return phrases[departmentId] || ["Hello!"];
            }
            
            updateSpeechBubbles() {
                this.characters.forEach(character => {
                    if (character.bubbleElement) {
                        this.positionSpeechBubble(character);
                    }
                });
            }
            
            updatePerformanceStats() {
                // Update FPS counter
                this.frameCount++;
                const now = performance.now();
                const elapsed = now - this.lastTime;
                
                if (elapsed > this.fpsInterval) {
                    this.fps = Math.round((this.frameCount * 1000) / elapsed);
                    document.getElementById('fps-counter').textContent = this.fps;
                    
                    this.lastTime = now;
                    this.frameCount = 0;
                }
                
                // Update object and triangle counts (simplified for demo)
                if (this.debugMode && now - this.lastStatsUpdate > 1000) {
                    this.lastStatsUpdate = now;
                    
                    let objectCount = 0;
                    let triangleCount = 0;
                    
                    this.scene.traverse(child => {
                        if (child.isMesh) {
                            objectCount++;
                            if (child.geometry) {
                                if (child.geometry.index) {
                                    triangleCount += child.geometry.index.count / 3;
                                } else if (child.geometry.attributes.position) {
                                    triangleCount += child.geometry.attributes.position.count / 3;
                                }
                            }
                        }
                    });
                    
                    document.getElementById('object-counter').textContent = objectCount;
                    document.getElementById('triangle-counter').textContent = triangleCount.toLocaleString();
                }
            }
            
            animate() {
                requestAnimationFrame(this.animate.bind(this));
                
                // Get delta time for smooth animations
                const deltaTime = Math.min(this.clock.getDelta(), 0.1);
                
                // Update controls
                this.controls.update();
                
                // Update characters
                this.updateCharacters(deltaTime);
                
                // Update roomba
                this.updateRoomba(deltaTime);
                
                // Update speech bubbles
                this.updateSpeechBubbles();
                
                // Update department labels
                this.updateLabelPositions();
                
                // Update performance stats
                this.updatePerformanceStats();
                
                // Render scene
                this.renderer.render(this.scene, this.camera);
            }
        }
        
        // Initialize the scene when the page loads
        window.addEventListener('load', () => {
            new OfficeScene();
        });
    </script>
</body>
</html>

