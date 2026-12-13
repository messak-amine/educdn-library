<#
.SYNOPSIS
  Variante AWS de BiblioCloud. Compare les en-tetes de deux requetes
  HEAD via CloudFront et d'une requete anonyme directe vers S3.
  PdfPath est le chemin relatif non encode du catalogue.

.EXAMPLE
  .\infra\verify-cdn.ps1 -CloudFrontUrl "https://d123456abcdef8.cloudfront.net" -S3Url "https://mon-bucket.s3.eu-west-3.amazonaws.com"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$CloudFrontUrl,

  [Parameter(Mandatory = $true)]
  [string]$S3Url,

  [string]$PdfPath = "supports/Big Data/Cours/Introduction au Big Data.pdf"
)

$cfBase = $CloudFrontUrl.TrimEnd("/")
$s3Base = $S3Url.TrimEnd("/")
$relPath = ($PdfPath.TrimStart("/") -split "/" | ForEach-Object { [Uri]::EscapeDataString($_) }) -join "/"

$cfTarget = "$cfBase/$relPath"
$s3Target = "$s3Base/$relPath"

function Show-ResponseHeaders([string]$Url) {
  Write-Host " URL : $Url"
  $headers = & curl.exe -sS -I -- $Url
  if ($LASTEXITCODE -ne 0) {
    throw "Echec de curl.exe (code $LASTEXITCODE)"
  }
  $headers | Select-String -Pattern "^(HTTP/|x-cache:|age:|x-amz-cf-pop:|content-type:|content-length:)"
}

Write-Host " Test 1 : Premiere requete vers CloudFront" -ForegroundColor Cyan
Show-ResponseHeaders $cfTarget

Start-Sleep -Seconds 1

Write-Host " Test 2 : Deuxieme requete vers CloudFront" -ForegroundColor Cyan
Show-ResponseHeaders $cfTarget

Write-Host " Test 3 : Acces direct au bucket S3 (403 attendu)" -ForegroundColor Yellow
Show-ResponseHeaders $s3Target
