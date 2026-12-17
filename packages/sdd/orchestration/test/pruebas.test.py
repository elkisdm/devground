#!/usr/bin/env python3
"""Contrato de pruebas.sh (E5–E7) con un repo aislado y pnpm simulado."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "pruebas.sh"
PNPM = """#!/usr/bin/env python3
import json, os, sys
from pathlib import Path

caso = os.environ["CASO"]
# «cero:b»: el paquete b no ejecuta pruebas y los demás pasan.
if caso.startswith("cero:"):
    caso = "cero" if Path.cwd().name == caso[5:] else "ok"
if sys.argv[1:4] == ["exec", "turbo", "ls"]:
    print(json.dumps({"packages": {"items": [{"path": p} for p in os.environ.get("PAQUETES", ".").split()]}}))
    sys.exit(caso == "error_ls")
if sys.argv[1:4] == ["exec", "turbo", "run"]:
    sys.exit(caso == "error")
assert sys.argv[1:3] == ["exec", "vitest"]
ruta = Path(next(a.split("=", 1)[1] for a in sys.argv if a.startswith("--outputFile.json=")))
if caso == "sin_reporte":
    sys.exit(0)
if caso in ("dañado", "mixto"):
    ruta.with_name("roto.json").write_text("{")
    if caso == "dañado":
        sys.exit(0)
fallo = caso in ("fallo", "fallo_oculto")
omitida = caso == "omitida"
estado = "failed" if fallo else "pending" if omitida else "passed"
resultados = [] if caso == "cero" else [{
    "name": str(Path.cwd() / "uno.test.js"),
    "status": "failed" if fallo else "passed",
    "assertionResults": [{"status": estado}],
}]
datos = {
    "numTotalTests": len(resultados),
    "numPassedTests": int(estado == "passed" and bool(resultados)),
    "numFailedTests": int(fallo),
    "numPendingTests": int(omitida),
    "testResults": resultados,
}
if caso in ("solo_total", "solo_aserciones"):
    del datos["numPassedTests"]
    if caso == "solo_total":
        del resultados[0]["assertionResults"]
    else:
        del datos["numTotalTests"]
ruta.write_text(json.dumps(datos))
sys.exit(caso in ("fallo", "error"))
"""


class Pruebas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not shutil.which("zsh"):
            if os.environ.get("CI") == "true":
                raise AssertionError("Falta zsh en CI para probar pruebas.sh")
            aviso = "Se omiten las pruebas de pruebas.sh porque falta zsh"
            print(aviso, file=sys.stderr)
            raise unittest.SkipTest(aviso)

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name).resolve()
        self.env = dict(os.environ, HOME=str(self.repo), PATH=f"{self.repo}:{os.environ['PATH']}")
        subprocess.run(["git", "init", "-q"], cwd=self.repo, env=self.env, check=True)
        (self.repo / "package.json").write_text('{"scripts":{"test":"vitest"}}')
        pnpm = self.repo / "pnpm"
        pnpm.write_text(PNPM)
        pnpm.chmod(0o755)
        self.turbo = self.repo / "turbo.json"
        self.fallidas = self.repo / ".pruebas" / "fallidas.txt"

    def correr(self, caso, *args, codigo=0):
        r = subprocess.run(["zsh", "-f", SCRIPT, *args], cwd=self.repo,
                           env=dict(self.env, CASO=caso), text=True,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=15)
        self.assertEqual(r.returncode, codigo, r.stdout)
        if codigo:
            self.assertNotIn("verde", r.stdout.lower())
        return r.stdout

    def test_e5_turbo_falla_sin_reportes(self):
        self.turbo.write_text("{}")
        salida = self.correr("error", "--todo", codigo=1)
        self.assertIn("falló sin detalle", salida)
        self.assertIn("salida", salida)
        self.assertIn("--todo", salida)
        self.assertIn("Turbo", salida)
        self.assertNotIn("0 archivo", salida)
        self.assertEqual(self.fallidas.read_text(), "")

    def test_e6_sustituye_lista_vieja_y_limpia_estado_al_pasar(self):
        self.correr("fallo", codigo=1)
        self.turbo.write_text("{}")
        self.correr("error", "--todo", codigo=1)
        self.assertEqual(self.fallidas.read_text(), "")
        self.assertIn("--todo", self.correr("ok", "--fallidas", codigo=1))
        salida = self.correr("ok", "--todo")
        self.assertIn("Turbo terminó bien", salida)
        self.assertIn("sin conteo", salida)
        self.assertNotIn("Todo verde", salida)
        self.assertIn("No hay fallidas", self.correr("ok", "--fallidas"))

    def test_e7_reporte_dañado_incluso_con_otro_valido(self):
        for caso in ("dañado", "mixto"):
            with self.subTest(caso=caso):
                self.assertIn("roto.json", self.correr(caso, "--paquetes", codigo=1))
                self.assertIn("--todo", self.correr("ok", "--fallidas", codigo=1))

    def test_e7_sin_ejecucion_no_hay_evidencia(self):
        for caso, args in (("cero", []), ("omitida", ["uno.js"]), ("sin_reporte", ["--todo"])):
            with self.subTest(caso=caso):
                salida = self.correr(caso, *args)
                self.assertIn("No se ejecutó ninguna prueba", salida)
                self.assertIn("no es evidencia", salida)
                self.assertNotIn("Todo verde", salida)
                self.assertIn("No hay fallidas", self.correr("ok", "--fallidas"))

    def paquetes(self, **scripts):
        self.turbo.write_text("{}")
        for nombre, script in scripts.items():
            (self.repo / nombre).mkdir()
            (self.repo / nombre / "package.json").write_text(json.dumps({"scripts": script}))
            (self.repo / nombre / "uno.js").write_text("")
        self.env["PAQUETES"] = " ".join(scripts)

    def test_nombra_el_paquete_donde_no_corrio_ninguna_prueba(self):
        self.paquetes(a={"test": "vitest"}, b={"test": "vitest"}, c={})
        for args in ([], ["--paquetes"], ["a/uno.js", "b/uno.js", "c/uno.js"]):
            with self.subTest(args=args):
                salida = self.correr("cero:b", *args)
                self.assertIn("0 archivo(s) de prueba fallando en lo que corrió", salida)
                self.assertIn("Sin pruebas ejecutadas en 2 paquete(s): b, c (no tiene script test).", salida)
                self.assertNotIn("Todo verde", salida)

    def test_todo_verde_si_corrieron_pruebas_en_todos_los_paquetes(self):
        self.paquetes(a={"test": "vitest"}, b={"test": "vitest"})
        salida = self.correr("ok", "--paquetes")
        self.assertIn("Todo verde", salida)
        self.assertNotIn("Sin pruebas ejecutadas", salida)

    def test_error_aunque_el_reporte_solo_tenga_exitos(self):
        self.assertIn("falló sin detalle", self.correr("error", codigo=1))

    def test_ejecucion_con_total_o_aserciones(self):
        for caso in ("solo_total", "solo_aserciones"):
            with self.subTest(caso=caso):
                self.assertIn("Todo verde", self.correr(caso))

    def test_error_al_listar_paquetes(self):
        self.turbo.write_text("{}")
        salida = self.correr("error_ls", "--paquetes", codigo=1)
        self.assertIn("No se pudieron listar los paquetes afectados", salida)
        self.assertIn("falló sin detalle", salida)

    def test_fallidas_con_detalle_y_reintento(self):
        salida = self.correr("fallo", "--todo", codigo=1)
        self.assertIn("1 archivo(s) de prueba fallando → repite con: pruebas.sh --fallidas", salida)
        self.assertEqual(self.fallidas.read_text(), f".\t{self.repo}/uno.test.js\n")
        reintento = self.correr("ok", "--fallidas")
        self.assertIn("Pasan los archivos que habían fallado", reintento)
        self.assertNotIn("Todo verde", reintento)
        self.assertEqual(self.fallidas.read_text(), "")
        self.assertIn("No hay fallidas", self.correr("ok", "--fallidas"))

    def test_reporte_fallido_aunque_pnpm_salga_con_cero(self):
        self.turbo.write_text("{}")
        self.correr("error", "--todo", codigo=1)
        self.assertIn("1 archivo", self.correr("fallo_oculto", codigo=1))
        self.assertIn("Pasan los archivos", self.correr("ok", "--fallidas"))

    def test_ayuda(self):
        salida = self.correr("ok", "--help")
        self.assertIn("--fallidas", salida)
        self.assertIn("sin detalle", salida)
        self.assertIn("--todo", salida)
        self.assertNotIn("set -u", salida)


if __name__ == "__main__":
    unittest.main()
