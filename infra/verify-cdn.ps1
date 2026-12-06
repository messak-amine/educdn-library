<#
.SYNOPSIS
  Script de verification pour le Mini-projet N° 2 (AWS S3 + CloudFront).
  Demontre :
    1) Telechargement d'un PDF via CloudFront (Requete 1 = Miss, Requete 2 = Hit)
    2) Refus d'acces direct au bucket S3 prive (HTTP 403 Forbidden)

.EXAMPLE
  .\infra\verify-cdn.ps1 -CloudFrontUrl "https://d123456abcdef8.cloudfront.net" -S3Url "https://mon-bucket.s3.eu-west-3.amazonaws.com"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$CloudFrontUrl,

  [Parameter(Mandatory = $true)]
  [string]$S3Url,

  [string]$PdfPath = "pdfs/cloud-01-s3-cloudfront-oac.pdf"
)

$cfBase = $CloudFrontUrl.TrimEnd("/")
$s3Base = $S3Url.TrimEnd("/")
$relPath = $PdfPath.TrimStart("/")

$cfTarget = "$cfBase/$relPath"
$s3Target = "$s3Base/$relPath"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host " Test 1 : Requete 1 vers CloudFront (Miss attendu)" -ForegroundColor Cyan
Write-Host " URL : $cfTarget"
Write-Host "==================================================" -ForegroundColor Cyan
$res1 = & curl.exe -s -I $cfTarget
$res1 | Select-String -Pattern "^(HTTP/|x-cache:|age:|x-amz-cf-pop:|content-type:|content-length:)"

Start-Sleep -Seconds 1

Write-Host ""
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host " Test 2 : Requete 2 successive (Hit attendu)" -ForegroundColor Cyan
Write-Host " URL : $cfTarget"
Write-Host "==================================================" -ForegroundColor Cyan
$res2 = & curl.exe -s -I $cfTarget
$res2 | Select-String -Pattern "^(HTTP/|x-cache:|age:|x-amz-cf-pop:|content-type:|content-length:)"

Write-Host ""
Write-Host "==================================================" -ForegroundColor Yellow
Write-Host " Test 3 : Acces direct au bucket S3 (403 attendu)" -ForegroundColor Yellow
Write-Host " URL : $s3Target"
Write-Host "==================================================" -ForegroundColor Yellow
$res3 = & curl.exe -s -i $s3Target
$res3 | Select-Object -First 15
