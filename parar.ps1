# Para o SlynGym: encerra o que estiver escutando nas portas 3001 (API) e 8081 (app web).
# Uso:  .\parar.ps1
foreach ($porta in 3001, 8081) {
    $donos = Get-NetTCPConnection -State Listen -LocalPort $porta -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique
    if (-not $donos) { Write-Host "Porta $porta ja estava livre"; continue }
    foreach ($id in $donos) {
        taskkill /PID $id /T /F | Out-Null     # /T leva junto os processos filhos (npm, node)
        Write-Host "Porta $porta liberada (processo $id encerrado)"
    }
}
