import json
import unittest

import spc

STABLE = [10, 10.2, 9.8, 10.1, 9.9, 10.0, 10.2, 9.8, 10.1, 9.9, 10.0, 10.1]


class TestParse(unittest.TestCase):
    def test_separadores_mixtos(self):
        self.assertEqual(spc.parse_numbers("1, 2;3\n4  5"), [1.0, 2.0, 3.0, 4.0, 5.0])

    def test_valor_invalido(self):
        with self.assertRaises(ValueError):
            spc.parse_numbers("1 2 abc")


class TestLimits(unittest.TestCase):
    def test_sigma_con_rango_movil(self):
        center, sigma = spc.control_limits([10, 12, 10, 12])
        self.assertAlmostEqual(center, 11)
        self.assertAlmostEqual(sigma, 2 / 1.128)

    def test_pocos_datos(self):
        with self.assertRaises(ValueError):
            spc.control_limits([1])


class TestSignals(unittest.TestCase):
    def test_proceso_estable_sin_senales(self):
        self.assertEqual(spc.analyze(STABLE)["signals"], [])
        self.assertTrue(spc.analyze(STABLE)["in_control"])

    def test_regla1_punto_fuera_de_3_sigma(self):
        res = spc.analyze(STABLE + [14])
        rules = [(s["index"], s["rule"]) for s in res["signals"]]
        self.assertIn((len(STABLE), 1), rules)
        self.assertFalse(res["in_control"])

    def test_regla4_ocho_del_mismo_lado(self):
        data = [9.9, 10.1, 9.9, 10.1, 10.2, 10.2, 10.3, 10.2, 10.3, 10.2, 10.3, 10.2]
        res = spc.analyze(data)
        self.assertTrue(any(s["rule"] == 4 for s in res["signals"]))

    def test_datos_constantes_no_fallan(self):
        res = spc.analyze([5, 5, 5, 5])
        self.assertEqual(res["sigma"], 0)
        self.assertEqual(res["signals"], [])

    def test_limites_simetricos(self):
        res = spc.analyze(STABLE)
        self.assertAlmostEqual(res["ucl"] - res["center"], res["center"] - res["lcl"])


class TestCapability(unittest.TestCase):
    def test_cp_cpk_centrado(self):
        cap = spc.capability(10, 0.1, lsl=9.4, usl=10.6)
        self.assertAlmostEqual(cap["cp"], 2.0)
        self.assertAlmostEqual(cap["cpk"], 2.0)

    def test_cpk_descentrado(self):
        cap = spc.capability(10.3, 0.1, lsl=9.4, usl=10.6)
        self.assertAlmostEqual(cap["cpk"], 1.0)

    def test_un_solo_limite(self):
        cap = spc.capability(10, 0.1, usl=10.6)
        self.assertNotIn("cp", cap)
        self.assertAlmostEqual(cap["cpk"], 2.0)

    def test_sin_limites(self):
        self.assertIsNone(spc.capability(10, 0.1))

    def test_limites_invertidos(self):
        with self.assertRaises(ValueError):
            spc.capability(10, 0.1, lsl=11, usl=9)


class TestJsonEntry(unittest.TestCase):
    def test_ok(self):
        out = json.loads(spc.analyze_json("10 10.2 9.8 10.1", "9", "11"))
        self.assertEqual(out["n"], 4)
        self.assertIn("cpk", out["capability"])

    def test_error_amigable(self):
        out = json.loads(spc.analyze_json("1 x"))
        self.assertIn("error", out)


if __name__ == "__main__":
    unittest.main()
