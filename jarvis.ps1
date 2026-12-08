# jarvis.ps1 - speaks, then opens Spotify, TradingView, Webull and Discord.
# Uses the installed Windows app if found, otherwise opens the website.
# Run: powershell -ExecutionPolicy Bypass -File jarvis.ps1

Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer

function Speak($text) {
    Write-Host "Jarvis: $text"
    $voice.Speak($text)
}

function Launch($name, $url) {
    Speak "Opening $name"
    $app = Get-StartApps | Where-Object { $_.Name -like "*$name*" } | Select-Object -First 1
    if ($app) {
        Start-Process "explorer.exe" "shell:AppsFolder\$($app.AppID)"
    } else {
        Start-Process $url
    }
}

Speak "Good to see you. Getting your workspace ready."
Launch "Spotify"     "https://open.spotify.com"
Launch "TradingView" "https://www.tradingview.com/chart"
Launch "Webull"      "https://app.webull.com"
Launch "Discord"     "https://discord.com/app"
Speak "All set."
