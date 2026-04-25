import re

def clean_game_name(title):
    if not title:
        return ""
    
    # Roblox Handling
    if "Roblox" in title:
        # Roblox titles can be "Roblox - GameName" or "GameName - Roblox" or just "GameName"
        # If the user is in a specific game like "The World Mastery 2", we want to keep that.
        parts = [p.strip() for p in title.split("-")]
        game_parts = [p for p in parts if "Roblox" not in p and p]
        if game_parts:
            return game_parts[0]
        
        # Check for other separators like |
        parts = [p.strip() for p in title.split("|")]
        game_parts = [p for p in parts if "Roblox" not in p and p]
        if game_parts:
            return game_parts[0]

        return "Roblox"

    # Remove platform suffixes
    suffixes = [
        " - Steam", 
        " - Epic Games Store", 
        " - Epic Games", 
        " - GOG.com", 
        " - Origin", 
        " - Uplay", 
        " - Battle.net"
    ]
    for suffix in suffixes:
        if title.endswith(suffix):
            title = title[:-len(suffix)]
            break
    
    # Remove version numbers (e.g., v1.2.3, 1.20, Version 1.0)
    title = re.sub(r'\bv?\d+(\.\d+)+\b', '', title)
    title = re.sub(r'Version\s+\d+(\.\d+)*', '', title, flags=re.IGNORECASE)
    
    # Remove bits (64-bit, 32-bit)
    title = re.sub(r'\(?64-bit\)?', '', title, flags=re.IGNORECASE)
    title = re.sub(r'\(?32-bit\)?', '', title, flags=re.IGNORECASE)
    
    # Remove special characters ™ and ®
    title = title.replace("™", "").replace("®", "")
    
    # Clean up whitespace
    title = re.sub(r'\s+', ' ', title).strip()
    
    # If the title ended up empty or just symbols, return empty
    if not re.search(r'[a-zA-Z0-9]', title):
        return ""

    return title

def is_system_app(process_name, window_title):
    # If the app is looking at itself, return 'SELF'
    pname_lower = process_name.lower()
    if pname_lower in ["electron.exe", "python.exe"] or "GameSense AI" in window_title:
        return "SELF"

    # CRITICAL: Never ignore Roblox
    if "roblox" in pname_lower or "roblox" in window_title.lower():
        return False

    ignore_processes = [
        "explorer.exe", "taskhostw.exe", "msedge.exe", "chrome.exe", 
        "firefox.exe", "code.exe", "discord.exe", "spotify.exe", 
        "slack.exe", "teams.exe", "notepad.exe", "cmd.exe", "powershell.exe"
    ]
    ignore_titles = [
        "Settings", "Task Manager", "Calculator", "Microsoft Store",
        "Windows Input Experience", "Program Manager", "Task Switching",
        "Search", "Start", "NVIDIA Container"
    ]
    
    if pname_lower in ignore_processes:
        return True
    
    for ignore_title in ignore_titles:
        if ignore_title.lower() in window_title.lower():
            return True
            
    return False
