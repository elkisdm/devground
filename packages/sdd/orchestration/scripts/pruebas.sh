#!/bin/zsh
# pruebas.sh: corre solo las pruebas que hacen falta (estándar global de Elkis, 2026-12-09).
#
# Uso, desde la raíz de un repo con turbo + vitest (o un paquete con vitest):
#   pruebas.sh                 afectadas: paquetes con cambios frente a origin/main y, en cada uno, solo los
#                              archivos de prueba que importan algo cambiado (grafo de imports de vitest).
#   pruebas.sh <archivo>...    solo las pruebas relacionadas con esos archivos (vitest related).
#   pruebas.sh --fallidas      repite solo los archivos de prueba que fallaron en la última corrida.
#   pruebas.sh --paquetes      paquetes afectados completos (hito, antes de pedir corte).
#   pruebas.sh --todo          suite completa (solo antes de mezclar a main si el CI no corre).
# Opciones: --desde <ref> (por defecto origin/main).
#
# Cada corrida guarda los archivos que fallaron en .pruebas/fallidas.txt (raíz del repo, ignorado por git).
# Turbo además cachea por paquete: un paquete que ya pasó con las mismas entradas no se vuelve a correr.
set -u
DESDE=origin/main
MODO=afectadas
ARCHIVOS=()
while (( $# )); do
  case $1 in
    --desde) DESDE=$2; shift 2 ;;
    --fallidas) MODO=fallidas; shift ;;
    --paquetes) MODO=paquetes; shift ;;
    --todo) MODO=todo; shift ;;
    -h|--help) sed -n 2,14p $0; exit 0 ;;
    *) MODO=relacionadas; ARCHIVOS+=("$1"); shift ;;
  esac
done

RAIZ=$(git rev-parse --show-toplevel) || exit 1
cd "$RAIZ" || exit 1
mkdir -p .pruebas
grep -qx '.pruebas/' .git/info/exclude 2>/dev/null || echo '.pruebas/' >> "$(git rev-parse --git-common-dir)/info/exclude"
REPORTES="$RAIZ/.pruebas/json"
rm -rf "$REPORTES"; mkdir -p "$REPORTES"
TURBO=0; [ -f turbo.json ] && TURBO=1

correr_paquete() { # $1 = carpeta del paquete; resto = args de vitest
  local dir=$1; shift
  ( cd "$dir" || exit 1
    pnpm exec vitest run "$@" --reporter=default --reporter=json --outputFile.json="$REPORTES/$(echo $dir | tr / _).json" )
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
  paquetes)
    for p in $(paquetes_afectados); do tiene_test $p || continue; echo "▸ $p (completo)"; correr_paquete $p || ESTADO=1; done ;;
  afectadas)
    for p in $(paquetes_afectados); do
      tiene_test $p || continue
      echo "▸ $p (solo lo afectado desde $DESDE)"
      correr_paquete $p --changed "$DESDE" --passWithNoTests || ESTADO=1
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
      tiene_test $p || continue
      echo "▸ $p (relacionadas)"
      ( cd $p && pnpm exec vitest related $ABS --run --passWithNoTests \
          --reporter=default --reporter=json --outputFile.json="$REPORTES/$(echo $p | tr / _).json" ) || ESTADO=1
    done ;;
  fallidas)
    [ -s .pruebas/fallidas.txt ] || { echo "No hay fallidas registradas en .pruebas/fallidas.txt"; exit 0; }
    typeset -A POR_PAQ
    while IFS=$'\t' read -r p f; do POR_PAQ[$p]+=" $f"; done < .pruebas/fallidas.txt
    for p in ${(k)POR_PAQ}; do
      echo "▸ $p (solo las que fallaron)"
      correr_paquete $p ${=POR_PAQ[$p]} || ESTADO=1
    done ;;
esac

# Registra las fallidas de esta corrida (paquete<TAB>archivo) para --fallidas.
python3 - "$RAIZ" "$REPORTES" "$MODO" <<'EOF'
import json, os, sys, glob
raiz, reportes, modo = sys.argv[1:]
fallidas = []
for r in glob.glob(os.path.join(reportes, '*.json')):
    try:
        d = json.load(open(r))
    except Exception:
        continue
    for t in d.get('testResults', []):
        if t.get('status') == 'failed':
            f = t['name']
            d2 = os.path.dirname(f)
            while d2 != raiz and not os.path.exists(os.path.join(d2, 'package.json')):
                d2 = os.path.dirname(d2)
            fallidas.append((os.path.relpath(d2, raiz) if d2 != raiz else '.', f))
destino = os.path.join(raiz, '.pruebas', 'fallidas.txt')
with open(destino, 'w') as fh:
    for p, f in sorted(set(fallidas)):
        fh.write(f'{p}\t{f}\n')
print(f'\n{len(set(fallidas))} archivo(s) de prueba fallando' + (' → repite con: pruebas.sh --fallidas' if fallidas else '. Todo verde.'))
EOF
exit $ESTADO
