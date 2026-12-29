#!/bin/zsh
# pruebas.sh: corre solo las pruebas que hacen falta (estándar global de Elkis, 2026-12-09).
#
# Uso, desde la raíz de un repo con turbo + vitest (o un paquete con vitest):
#   pruebas.sh                 afectadas: paquetes con cambios frente a origin/main y, en cada uno, solo los
#                              archivos de prueba que importan algo cambiado (grafo de imports de vitest).
#   pruebas.sh <archivo>...    solo las pruebas relacionadas con esos archivos (vitest related).
#   pruebas.sh --fallidas      repite solo los archivos de prueba que fallaron en la última corrida.
#   pruebas.sh --paquetes      paquetes afectados completos (hito, antes de pedir corte).
#   pruebas.sh --todo          suite completa: una vez antes de mezclar, sin CI, y solo si el cambio toca base de datos,
#                              dinero, permisos o piezas compartidas (ADR-0055).
# Opciones: --desde <ref> (por defecto origin/main).
#   Si la corrida falló sin detalle, revisa la salida y repite con pruebas.sh --todo.
# Cada corrida guarda los archivos que fallaron en .pruebas/fallidas.txt (raíz del repo, ignorado por git).
# Si en algún paquete afectado no corrió ninguna prueba, el resumen lo nombra en vez de decir «Todo verde».
# Turbo además cachea por paquete: un paquete que ya pasó con las mismas entradas no se vuelve a correr.
set -u
set -o pipefail
DESDE=origin/main
MODO=afectadas
ARCHIVOS=()
while (( $# )); do
  case $1 in
    --desde) DESDE=$2; shift 2 ;;
    --fallidas) MODO=fallidas; shift ;;
    --paquetes) MODO=paquetes; shift ;;
    --todo) MODO=todo; shift ;;
    -h|--help) sed -n 2,16p $0; exit 0 ;;
    *) MODO=relacionadas; ARCHIVOS+=("$1"); shift ;;
  esac
done

RAIZ=$(git rev-parse --show-toplevel) || exit 1
cd "$RAIZ" || exit 1
mkdir -p .pruebas || exit 1
grep -qx '.pruebas/' .git/info/exclude 2>/dev/null || echo '.pruebas/' >> "$(git rev-parse --git-common-dir)/info/exclude"
REPORTES="$RAIZ/.pruebas/json"
rm -rf "$REPORTES" && mkdir -p "$REPORTES" || exit 1
TURBO=0; [ -f turbo.json ] && TURBO=1
# paquete<TAB>reporte esperado (vacío si no tiene script test): para nombrar dónde no corrió ninguna prueba.
PAQUETES_VISTOS="$RAIZ/.pruebas/paquetes.txt"
: > "$PAQUETES_VISTOS" || exit 1

anotar() { printf '%s\t%s\n' "$1" "${2:-}" >> "$PAQUETES_VISTOS"; }
reporte_de() { echo "$REPORTES/$(echo $1 | tr / _).json"; }

correr_paquete() { # $1 = carpeta del paquete; resto = args de vitest
  local dir=$1 reporte; shift
  reporte=$(reporte_de $dir)
  anotar $dir $reporte
  ( cd "$dir" || exit 1
    pnpm exec vitest run "$@" --reporter=default --reporter=json --outputFile.json="$reporte" )
}

paquetes_afectados() {
  if (( TURBO )); then
    pnpm exec turbo ls --affected --output=json 2>/dev/null \
      | python3 -c 'import json,sys; d=json.load(sys.stdin); [print(p["path"]) for p in d["packages"]["items"]]'
  else
    echo .
  fi
}

tiene_test() { [ -f "$1/package.json" ] && python3 -c 'import json,sys; sys.exit(0 if "test" in json.load(open(sys.argv[1])).get("scripts",{}) else 1)' "$1/package.json"; }

ESTADO=0
case $MODO in
  todo)
    if (( TURBO )); then pnpm exec turbo run test --continue || ESTADO=1; else correr_paquete . || ESTADO=1; fi ;;
  paquetes|afectadas)
    PAQUETES=$(paquetes_afectados) || { echo "No se pudieron listar los paquetes afectados (turbo ls --affected)."; ESTADO=1; }
    for p in ${(f)PAQUETES}; do
      tiene_test $p || { anotar $p; continue; }
      if [[ $MODO = paquetes ]]; then
        echo "▸ $p (completo)"
        correr_paquete $p || ESTADO=1
      else
        echo "▸ $p (solo lo afectado desde $DESDE)"
        correr_paquete $p --changed "$DESDE" --passWithNoTests || ESTADO=1
      fi
    done ;;
  relacionadas)
    # Solo en el paquete de cada archivo: es la vuelta rápida mientras se desarrolla. Los paquetes que lo
    # importan se cubren en el hito (modo por defecto), porque los índices (index.ts) hacen que casi todo
    # «importe» casi todo (medido 09-12: un cambio en guardas-qr.ts arrastraba 241 archivos de apps/api).
    ABS=(${ARCHIVOS:A})
    PAQS=()
    for abs in $ABS; do
      d=${abs:h}
      while [ "$d" != "$RAIZ" ] && [ ! -f "$d/package.json" ]; do d=${d:h}; done
      [ "$d" = "$RAIZ" ] && PAQS+=(.) || PAQS+=(${d#$RAIZ/})
    done
    for p in ${(u)PAQS}; do
      tiene_test $p || { anotar $p; continue; }
      echo "▸ $p (relacionadas)"
      anotar $p $(reporte_de $p)
      ( cd $p && pnpm exec vitest related $ABS --run --passWithNoTests \
          --reporter=default --reporter=json --outputFile.json="$(reporte_de $p)" ) || ESTADO=1
    done ;;
  fallidas)
    if [[ -f .pruebas/sin-detalle ]]; then
      echo "La última corrida falló sin detalle. Repite con pruebas.sh --todo."
      exit 1
    fi
    [ -s .pruebas/fallidas.txt ] || { echo "No hay fallidas registradas en .pruebas/fallidas.txt"; exit 0; }
    typeset -A POR_PAQ
    while IFS=$'\t' read -r p f; do POR_PAQ[$p]+=" $f"; done < .pruebas/fallidas.txt
    for p in ${(k)POR_PAQ}; do
      echo "▸ $p (solo las que fallaron)"
      correr_paquete $p ${=POR_PAQ[$p]} || ESTADO=1
    done ;;
esac

# Registra las fallidas de esta corrida (paquete<TAB>archivo) para --fallidas.
python3 - "$RAIZ" "$REPORTES" "$MODO" "$TURBO" "$ESTADO" <<'EOF'
import json, sys
from pathlib import Path

raiz = Path(sys.argv[1])
reportes = Path(sys.argv[2])
modo, turbo, estado = sys.argv[3:]
error = estado != '0'
fallidas = set()
ejecutadas = 0
con_pruebas = set()
# Path.glob incluye el reporte oculto del paquete raíz (..json).
archivos = list(reportes.glob('*.json'))
for ruta in archivos:
    previas = ejecutadas
    try:
        datos = json.loads(ruta.read_text())
        resultados = datos['testResults']
        if 'numPassedTests' in datos:
            ejecutadas += datos['numPassedTests'] + datos.get('numFailedTests', 0)
        elif 'numTotalTests' in datos:
            ejecutadas += datos['numTotalTests'] - datos.get('numPendingTests', 0) - datos.get('numTodoTests', 0)
        else:
            ejecutadas += sum(a['status'] == 'passed' for t in resultados for a in t.get('assertionResults', []))
        if ejecutadas > previas:
            con_pruebas.add(str(ruta))
        if datos.get('numFailedTests') or datos.get('success') is False:
            error = True
        for t in resultados:
            if t['status'] != 'failed':
                continue
            archivo = t['name']
            paquete = (raiz / archivo).parent
            while raiz in paquete.parents and not (paquete / 'package.json').exists():
                paquete = paquete.parent
            fallidas.add((paquete.relative_to(raiz), archivo))
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        print(f'Reporte ilegible {ruta}: {exc}', file=sys.stderr)
        error = True

destino = raiz / '.pruebas'
with (destino / 'fallidas.txt').open('w') as fh:
    for paquete, archivo in sorted(fallidas):
        fh.write(f'{paquete}\t{archivo}\n')

marca = destino / 'sin-detalle'
if error and not fallidas:
    marca.touch()
    print('La corrida falló sin detalle de la prueba afectada. Revisa la salida y repite con pruebas.sh --todo.')
    if turbo == '1':
        print('Turbo cachea los paquetes que pasaron y repite solo los que fallaron con las mismas entradas.')
    sys.exit(1)

vistos = [l.split('\t') for l in (destino / 'paquetes.txt').read_text().splitlines()]
sin_pruebas = [p if r else f'{p} (no tiene script test)' for p, r in vistos if r not in con_pruebas]

marca.unlink(missing_ok=True)
if fallidas:
    print(f'\n{len(fallidas)} archivo(s) de prueba fallando → repite con: pruebas.sh --fallidas')
    sys.exit(1)
if ejecutadas > 0 and modo == 'fallidas':
    print('\nPasan los archivos que habían fallado. El resto no se volvió a correr.')
elif ejecutadas > 0 and sin_pruebas:
    print('\n0 archivo(s) de prueba fallando en lo que corrió.')
elif ejecutadas > 0:
    print('\n0 archivo(s) de prueba fallando. Todo verde.')
elif modo == 'todo' and turbo == '1' and not archivos:
    print('Turbo terminó bien, sin conteo de pruebas.')
else:
    print('No se ejecutó ninguna prueba. Esto no es evidencia de que las pruebas pasen.')
if sin_pruebas:
    print(f'Sin pruebas ejecutadas en {len(sin_pruebas)} paquete(s): {", ".join(sin_pruebas)}.')
EOF
