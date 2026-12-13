# stash-plugins

Repository personale di plugin per [StashApp](https://stashapp.cc/).

## Plugin inclusi

- **[renamerOnUpdate](plugins/renamerOnUpdate/README.md)**: rinomina e sposta i file delle scene in base a template configurabili per Studio, Tag o Default, con interfaccia di configurazione integrata direttamente nella UI web di StashApp.

## Importare su StashApp (Plugin Source)

1. Su GitHub, abilita **GitHub Pages** su questa repository:
   - Vai su **Settings → Pages** (`https://github.com/f0xlights/stash-plugins/settings/pages`).
   - Sotto **Build and deployment → Source**, seleziona **GitHub Actions**.
   - *(Nota: sugli account GitHub Free, GitHub Pages è disponibile solo per repository pubbliche; con GitHub Pro/Enterprise funziona anche su repository private).*
2. Su StashApp, vai su **Settings → Plugins → Available Plugins → Add Source** e incolla questo link:

```text
https://f0xlights.github.io/stash-plugins/main/index.yml
```

3. Salva la sorgente, espandila e installa **renamerOnUpdate**.

## Configurazione rapida via Web UI

Una volta installato e ricaricato StashApp:
- Clicca su **Renamer Config** nella barra di navigazione in alto (oppure apri `/plugin/renamerOnUpdate`).
- Seleziona uno **Studio** di Stash, componi il template usando le variabili cliccabili (es. `$year$ $femaleperformers$ - $studio$ - $title$`), verifica l'anteprima live e salva.
