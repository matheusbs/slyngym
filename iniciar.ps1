# Sobe o SlynGym (API na porta 3001 e app web na porta 8081) em janelas proprias, que continuam
# rodando mesmo se voce fechar este terminal. Uso:  .\iniciar.ps1   (ou  .\iniciar.ps1 -SemNavegador)
param([switch]$SemNavegador)

$ErrorActionPreference = 'Stop'
$raiz = $PSScriptRoot

# O backend usa node:sqlite, que exige Node 22.13 ou mais novo
$versao = [version](node --version).TrimStart('v')
if ($versao -lt [version]'22.13') { throw "Node $versao e antigo demais: instale o Node 22.13+ (https://nodejs.org)." }

function Porta-Aberta($porta) {
    [bool](Get-NetTCPConnection -State Listen -LocalPort $porta -ErrorAction SilentlyContinue)
}

function Iniciar-Servico($nome, $pasta, $porta, $comando) {
    if (Porta-Aberta $porta) { Write-Host "[$nome] ja esta rodando na porta $porta"; return }
    if (-not (Test-Path (Join-Path $pasta 'node_modules'))) {
        Write-Host "[$nome] instalando dependencias (so na primeira vez)..."
        Push-Location $pasta; npm install; Pop-Location
    }
    Write-Host "[$nome] iniciando na porta $porta..."
    $janela = "`$Host.UI.RawUI.WindowTitle = 'SlynGym - $nome'; Set-Location '$pasta'; $comando"
    Start-Process powershell -ArgumentList '-NoExit', '-Command', $janela -WindowStyle Minimized
}

Iniciar-Servico 'API'      (Join-Path $raiz 'backend')  3001 'npm run dev'
Iniciar-Servico 'App web'  (Join-Path $raiz 'frontend') 8081 'npm start -- --localhost --port 8081'   # sem --web: o Expo nao abre navegador por conta propria (quem abre e este script)

# Espera as duas portas abrirem (o app web pode levar alguns minutos na primeira vez)
foreach ($porta in 3001, 8081) {
    $limite = (Get-Date).AddSeconds(240)
    while (-not (Porta-Aberta $porta) -and (Get-Date) -lt $limite) { Start-Sleep -Seconds 2 }
    if (-not (Porta-Aberta $porta)) { throw "A porta $porta nao abriu em 4 minutos. Veja a janela 'SlynGym' minimizada na barra de tarefas." }
}

Write-Host ''
Write-Host 'Tudo no ar:'
Write-Host '  App: http://localhost:8081'
Write-Host '  API: http://localhost:3001/api/perfil'
Write-Host 'Para parar: .\parar.ps1'
if (-not $SemNavegador) { Start-Process 'http://localhost:8081' }
