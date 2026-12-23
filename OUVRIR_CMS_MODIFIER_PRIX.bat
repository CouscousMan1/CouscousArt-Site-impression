@echo off
chcp 65001 >nul
title Sveltia CMS Local + Publication automatique CouscousArt
cd /d "%~dp0"

REM 1. Demarrer la synchro automatique local -> GitHub (si pas deja lancee)
start "Synchro auto CouscousArt" /min python "%~dp0auto_push_sveltia.py"

REM 2. Demarrer le serveur local pour le site et l'admin Sveltia (si pas deja lance)
start "Serveur site CouscousArt" /min python "%~dp0serve.py"

timeout /t 3 /nobreak >nul

REM 3. Ouvrir Sveltia en mode local sans code ni token
start "" "http://localhost:8080/admin/"

echo ============================================================
echo  Sveltia CMS local est ouvert dans ton navigateur.
echo  1. Clique sur le bouton « Travailler avec un depot local »
echo  2. Choisis le dossier : %~dp0
echo     (Selectionner le dossier "CouscousArt-Site" et valider l'acces)
echo  3. Modifie tes prix dans « Boutique - Produits et prix »
echo  4. Clique sur « Enregistrer / Publier » dans Sveltia :
echo     le script vert le pousse TOUT SEUL sur GitHub en ligne !
echo.
echo  Cette fenetre peut etre fermee ; les 2 petites fenetres reduites
echo  dans la barre des taches font tourner le site et la synchro.
echo ============================================================
timeout /t 15 >nul
