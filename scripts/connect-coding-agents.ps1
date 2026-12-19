<#
.SYNOPSIS
  1-Click Unified Setup for Antigravity, Codex CLI, and Claude Code MCP Quota Bridge.
.DESCRIPTION
  Configures the shared `creative-hook-lab` MCP server across installed local coding agents
  on Windows PowerShell 5.1+ without touching Claude internal files directly.
#>
[CmdletBinding()]
param(
  [string]$Url = "https://100videosaday.happy-candlevn.workers.dev",
  [string]$Token = "",
  [switch]$ApplyCodex,
  [switch]$ApplyClaudeCli,
  [switch]$SkipAntigravity
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$cleanUrl = $Url.TrimEnd("/")
$repoRoot = Split-Path -Parent $PSScriptRoot
$mcpServerPath = Join-Path $repoRoot "mcp\creative-hook-lab-mcp.mjs"

if (-not (Test-Path $mcpServerPath)) {
  throw "Khong tim thay MCP server tai: $mcpServerPath"
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  throw "Can cai Node.js (>= 20) trong PATH de chay creative-hook-lab-mcp.mjs."
}

$plainToken = $Token.Trim()
if (-not $plainToken -and $env:EVG_TOKEN) { $plainToken = $env:EVG_TOKEN.Trim() }
if (-not $plainToken -and $env:CHL_EVG_TOKEN) { $plainToken = $env:CHL_EVG_TOKEN.Trim() }

$bstr = [IntPtr]::Zero
if (-not $plainToken) {
  $secure = Read-Host "Nhap EVG_TOKEN de ket noi 3 Coding Agent (khong hien thi)" -AsSecureString
  try {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $plainToken = ([Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)).Trim()
  } finally {
    if ($bstr -ne [IntPtr]::Zero) {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
  }
}

if (-not $plainToken) {
  throw "Thieu EVG_TOKEN. Truyen qua -Token, bien moi truong EVG_TOKEN, hoac nhap khi duoc hoi."
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Set-JsonProperty {
  param(
    [Parameter(Mandatory = $true)]$Object,
    [Parameter(Mandatory = $true)][string]$Name,
    [Parameter(Mandatory = $true)]$Value
  )
  $existing = $Object.PSObject.Properties[$Name]
  if ($existing) {
    $existing.Value = $Value
  } else {
    $Object | Add-Member -MemberType NoteProperty -Name $Name -Value $Value
  }
}

Write-Host ""
Write-Host "=== Creative Hook Lab · 3-Coding-Agent MCP Quota Bridge ===" -ForegroundColor Cyan
Write-Host "Worker URL : $cleanUrl"
Write-Host "MCP Server : $mcpServerPath"
Write-Host ""

# Detect installed agents
$antiDir = Join-Path $env:USERPROFILE ".gemini\antigravity"
$codexDir = Join-Path $env:USERPROFILE ".codex"
$codexCmd = Get-Command codex -ErrorAction SilentlyContinue
$claudeCmd = Get-Command claude -ErrorAction SilentlyContinue

Write-Host "[1/4] Phat hien Coding Agent tren may:" -ForegroundColor Yellow
Write-Host ("  - Antigravity : " + $(if (Test-Path $antiDir) { "Co ($antiDir)" } else { "Chua thay thu muc .gemini\antigravity" }))
Write-Host ("  - Codex CLI   : " + $(if ($codexCmd -or (Test-Path $codexDir)) { "Co" } else { "Chua thay trong PATH / .codex" }))
Write-Host ("  - Claude Code : " + $(if ($claudeCmd) { "Co ($($claudeCmd.Source))" } else { "Chua thay lenh claude trong PATH" }))
Write-Host ""

# 1. Antigravity
Write-Host "[2/4] Antigravity (Flow Video · Google Nano Banana 3 · Gemini):" -ForegroundColor Yellow
$antiConfigPath = Join-Path $antiDir "mcp_config.json"
if (-not $SkipAntigravity) {
  if (-not (Test-Path $antiDir)) {
    New-Item -ItemType Directory -Path $antiDir -Force | Out-Null
  }
  $rootObj = New-Object PSObject
  if (Test-Path $antiConfigPath) {
    $rawJson = [System.IO.File]::ReadAllText($antiConfigPath, $utf8NoBom)
    if ($rawJson.Trim()) {
      $parsed = $rawJson | ConvertFrom-Json
      if ($parsed) { $rootObj = $parsed }
    }
  }
  $mcpServers = $rootObj.PSObject.Properties["mcpServers"]
  if (-not $mcpServers -or -not $mcpServers.Value) {
    Set-JsonProperty -Object $rootObj -Name "mcpServers" -Value (New-Object PSObject)
  }

  $envObj = New-Object PSObject
  Set-JsonProperty -Object $envObj -Name "HOOKLAB_BASE_URL" -Value $cleanUrl
  Set-JsonProperty -Object $envObj -Name "CHL_BASE_URL" -Value $cleanUrl
  Set-JsonProperty -Object $envObj -Name "EVG_TOKEN" -Value $plainToken
  Set-JsonProperty -Object $envObj -Name "CHL_EVG_TOKEN" -Value $plainToken
  Set-JsonProperty -Object $envObj -Name "CHL_AGENT_ID" -Value "antigravity"

  $serverObj = New-Object PSObject
  Set-JsonProperty -Object $serverObj -Name "command" -Value "node"
  Set-JsonProperty -Object $serverObj -Name "args" -Value @($mcpServerPath)
  Set-JsonProperty -Object $serverObj -Name "env" -Value $envObj

  Set-JsonProperty -Object $rootObj.mcpServers -Name "creative-hook-lab" -Value $serverObj
  $updatedJson = ($rootObj | ConvertTo-Json -Depth 12) + "`n"
  [System.IO.File]::WriteAllText($antiConfigPath, $updatedJson, $utf8NoBom)
  Write-Host "  -> Da cap nhat creative-hook-lab vao: $antiConfigPath (giu nguyen cac MCP server khac)." -ForegroundColor Green
} else {
  Write-Host "  -> Bo qua Antigravity theo co -SkipAntigravity."
}
Write-Host ""

# 2. Codex CLI
Write-Host "[3/4] Codex CLI (GPT Image 2.5 Flare · GPT-6.1):" -ForegroundColor Yellow
$tomlEscapedPath = $mcpServerPath.Replace("\", "\\")
$codexSnippetMasked = @"
[mcp_servers.creative-hook-lab]
command = "node"
args = ["$tomlEscapedPath"]

[mcp_servers.creative-hook-lab.env]
HOOKLAB_BASE_URL = "$cleanUrl"
CHL_BASE_URL = "$cleanUrl"
EVG_TOKEN = "<EVG_TOKEN>"
CHL_EVG_TOKEN = "<EVG_TOKEN>"
CHL_AGENT_ID = "codex"
"@

if ($ApplyCodex) {
  if (-not (Test-Path $codexDir)) {
    New-Item -ItemType Directory -Path $codexDir -Force | Out-Null
  }
  $codexConfigPath = Join-Path $codexDir "config.toml"
  $existingToml = ""
  if (Test-Path $codexConfigPath) {
    $existingToml = [System.IO.File]::ReadAllText($codexConfigPath, $utf8NoBom)
  }
  $lines = @()
  if ($existingToml) {
    $skipSection = $false
    foreach ($line in ($existingToml -split "`r?`n")) {
      $trim = $line.Trim()
      if ($trim -match '^\[(.+)\]$') {
        $sectionName = $Matches[1].Trim()
        if ($sectionName -eq "mcp_servers.creative-hook-lab" -or $sectionName -eq "mcp_servers.creative-hook-lab.env") {
          $skipSection = $true
          continue
        } else {
          $skipSection = $false
        }
      }
      if (-not $skipSection) {
        $lines += $line
      }
    }
  }
  $codexBlockReal = $codexSnippetMasked.Replace("<EVG_TOKEN>", $plainToken)
  $joined = (($lines -join "`n").TrimEnd())
  $finalToml = if ($joined) { "$joined`n`n$codexBlockReal`n" } else { "$codexBlockReal`n" }
  [System.IO.File]::WriteAllText($codexConfigPath, $finalToml, $utf8NoBom)
  Write-Host "  -> Da ghi [mcp_servers.creative-hook-lab] vao: $codexConfigPath" -ForegroundColor Green
} else {
  Write-Host "  -> Dan block sau vao `$env:USERPROFILE\.codex\config.toml (hoac chay lai voi -ApplyCodex):"
  Write-Host $codexSnippetMasked -ForegroundColor DarkGray
}
Write-Host ""

# 3. Claude Code (NEVER directly edit Claude internal config files; only official CLI!)
Write-Host "[4/4] Claude Code (Claude Opus 5.5 · Kich ban & MEGA JSON):" -ForegroundColor Yellow
$claudeCmdDisplay = "claude mcp add creative-hook-lab -e CHL_BASE_URL=$cleanUrl -e CHL_EVG_TOKEN=<EVG_TOKEN> -e CHL_AGENT_ID=claude -- node `"$mcpServerPath`""
Write-Host "  -> Lenh chinh thuc Claude CLI:"
Write-Host "     $claudeCmdDisplay" -ForegroundColor DarkGray

if ($ApplyClaudeCli) {
  if ($claudeCmd) {
    & claude mcp add creative-hook-lab -e "CHL_BASE_URL=$cleanUrl" -e "CHL_EVG_TOKEN=$plainToken" -e "CHL_AGENT_ID=claude" -- node $mcpServerPath
    if ($LASTEXITCODE -eq 0) {
      Write-Host "  -> Da chay claude mcp add thanh cong." -ForegroundColor Green
    } else {
      Write-Warning "claude mcp add tra ve ma loi $LASTEXITCODE. Hay kiem tra lai quyen/scope CLI."
    }
  } else {
    Write-Warning "Khong tim thay lenh 'claude' trong PATH; hay copy lenh tren va chay trong terminal co Claude CLI."
  }
}
Write-Host ""

# 4. Non-destructive status ping
Write-Host "[Verify] Dang kiem tra ket noi toi $cleanUrl/api/integrations/agent-bridge/status ..." -ForegroundColor Cyan
try {
  $headers = @{
    Authorization = "Bearer $plainToken"
    Accept        = "application/json"
  }
  $statusRes = Invoke-RestMethod -Uri "$cleanUrl/api/integrations/agent-bridge/status" -Method Get -Headers $headers
  if ($statusRes.ok) {
    Write-Host "Ket noi Bearer EVG_TOKEN thanh cong!" -ForegroundColor Green
    foreach ($ag in $statusRes.agents) {
      $badge = if ($ag.online) { "ONLINE" } else { "Chua ket noi (cho MCP heartbeat)" }
      Write-Host ("  - {0,-12} : {1} | {2}" -f $ag.displayName, $badge, $ag.quotaProfile.summary)
    }
    Write-Host ""
    Write-Host "Goi y: Mo moi coding agent va goi tool 'chl_agent_heartbeat' de node chuyen sang Online." -ForegroundColor Cyan
  } else {
    Write-Warning "API tra ve phan hoi khong hop le."
  }
} catch {
  Write-Warning ("Khong ping duoc status API: " + $_.Exception.Message)
}
