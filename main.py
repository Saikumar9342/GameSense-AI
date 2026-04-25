import os
import subprocess
import sys

def main():
    print("Launching GameSense AI - Phase 1...")
    
    # Path to the frontend directory
    frontend_dir = os.path.join(os.path.dirname(__file__), 'frontend')
    
    # Check if node_modules exists, if not, try to run npm install
    if not os.path.exists(os.path.join(frontend_dir, 'node_modules')):
        print("Installing frontend dependencies...")
        subprocess.run(['npm', 'install'], cwd=frontend_dir, shell=True)
    
    # Launch Electron
    print("Starting Electron...")
    try:
        subprocess.run(['npm', 'start'], cwd=frontend_dir, shell=True)
    except KeyboardInterrupt:
        print("\nShutting down...")

if __name__ == "__main__":
    main()
