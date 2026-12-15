[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-p]{32}$')]
    [string]$ExtensionId
)

$ErrorActionPreference = 'Stop'
$hostName = 'com.wikitree.browser_extension.copilot'
$registryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
$installRoot = Join-Path $env:LOCALAPPDATA 'WikiTreeBrowserExtension\CopilotManual'
$sourceRoot = $PSScriptRoot
$protocolFile = (Resolve-Path (Join-Path $sourceRoot '..\..\src\core\ai\copilot_manual_protocol.cjs')).Path
$nodePath = (Get-Command node.exe -ErrorAction Stop).Source

if (Test-Path -LiteralPath $registryPath) {
    throw "A Chrome native host registration already exists at $registryPath. Inspect it before changing it."
}
if (Test-Path -LiteralPath $installRoot) {
    throw "The installation directory already exists at $installRoot. Inspect it before changing it."
}
foreach ($required in @('native-host.mjs', 'session.mjs', 'package.json', 'node_modules')) {
    if (-not (Test-Path -LiteralPath (Join-Path $sourceRoot $required))) {
        throw "Missing companion dependency: $required"
    }
}

if (-not $PSCmdlet.ShouldProcess($installRoot, "Install the local companion and register it for extension $ExtensionId")) {
    return
}

$companionDir = Join-Path $installRoot 'tools\copilot-companion'
$protocolDir = Join-Path $installRoot 'src\core\ai'
New-Item -ItemType Directory -Path (Split-Path $installRoot -Parent) -Force | Out-Null
New-Item -ItemType Directory -Path $installRoot | Out-Null
New-Item -ItemType Directory -Path $companionDir, $protocolDir -Force | Out-Null
foreach ($file in @('native-host.mjs', 'session.mjs', 'package.json')) {
    Copy-Item -LiteralPath (Join-Path $sourceRoot $file) -Destination $companionDir
}
Copy-Item -LiteralPath (Join-Path $sourceRoot 'node_modules') -Destination $companionDir -Recurse
Copy-Item -LiteralPath $protocolFile -Destination $protocolDir

$launcher = Join-Path $installRoot 'native-host.cmd'
$manifest = Join-Path $installRoot 'native-host.json'
$installedHost = Join-Path $companionDir 'native-host.mjs'
$escapedNode = $nodePath.Replace('%', '%%')
$escapedHost = $installedHost.Replace('%', '%%')
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($launcher, "@echo off`r`nsetlocal DisableDelayedExpansion`r`n`"$escapedNode`" `"$escapedHost`"`r`n", $utf8)
$config = @{
    name = $hostName
    description = 'WikiTree Browser Extension manual public-source Copilot companion'
    path = $launcher
    type = 'stdio'
    allowed_origins = @("chrome-extension://$ExtensionId/")
} | ConvertTo-Json -Depth 3
[System.IO.File]::WriteAllText($manifest, $config, $utf8)

New-Item -Path (Split-Path $registryPath -Parent) -Force | Out-Null
New-Item -Path $registryPath | Out-Null
Set-Item -Path $registryPath -Value $manifest
Write-Output "Installed the native companion for extension $ExtensionId at $installRoot."
