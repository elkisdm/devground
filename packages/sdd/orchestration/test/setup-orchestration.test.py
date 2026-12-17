#!/usr/bin/env python3
"""Instalación de la plantilla de encargar.py en un HOME temporal (E9)."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SDD = Path(__file__).resolve().parents[2]
PLANTILLA = Path("plantillas/encargo-reglas.md")


class Instalacion(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.destino = self.home / ".claude" / PLANTILLA

    def instalar(self):
        subprocess.run(["node", SDD / "setup-orchestration.js"], cwd=self.home,
                       env=dict(os.environ, HOME=str(self.home)), check=True,
                       stdout=subprocess.PIPE)

    def test_copia_plantilla(self):
        self.instalar()
        self.assertEqual(self.destino.read_bytes(), (SDD / "orchestration" / PLANTILLA).read_bytes())

    def test_conserva_plantilla_propia(self):
        propia = b"Mis reglas\r\nSin salto final"
        self.destino.parent.mkdir(parents=True)
        self.destino.write_bytes(propia)
        self.instalar()
        self.assertEqual(self.destino.read_bytes(), propia)


if __name__ == "__main__":
    unittest.main()
