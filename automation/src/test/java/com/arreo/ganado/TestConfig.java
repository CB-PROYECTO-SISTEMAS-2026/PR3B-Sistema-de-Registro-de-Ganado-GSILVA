package com.arreo.ganado;

import java.io.IOException;
import java.io.InputStream;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Properties;

/**
 * Lee baseUrl / email / password desde:
 * 1) System properties (-Dlogin.email=... -Dlogin.password=...)
 * 2) config.properties (classpath o archivo en disco)
 */
public final class TestConfig {

  private static final Properties PROPS = load();

  private TestConfig() {}

  public static String baseUrl() {
    return first("baseUrl", "base.url", "http://localhost:3001");
  }

  public static String email() {
    return required("email", "login.email");
  }

  public static String password() {
    return required("password", "login.password");
  }

  private static String required(String fileKey, String sysKey) {
    String value = first(fileKey, sysKey, null);
    if (isMissing(value)) {
      throw new IllegalStateException(
          "Falta credencial '"
              + fileKey
              + "'. Editá src/test/resources/config.properties "
              + "(o pasá -D"
              + sysKey
              + "=...), luego en Eclipse: Project → Clean / Refresh.");
    }
    return value.trim();
  }

  private static boolean isMissing(String value) {
    if (value == null || value.isBlank()) {
      return true;
    }
    String v = value.trim().toLowerCase();
    return v.contains("ejemplo") || v.equals("tu_password") || v.startsWith("tu_correo");
  }

  private static String first(String fileKey, String sysKey, String defaultValue) {
    String fromSys = System.getProperty(sysKey);
    if (fromSys != null && !fromSys.isBlank()) {
      return fromSys.trim();
    }
    String fromFile = PROPS.getProperty(fileKey);
    if (fromFile != null && !fromFile.isBlank()) {
      return fromFile.trim();
    }
    return defaultValue;
  }

  private static Properties load() {
    Properties props = new Properties();

    // 1) Archivo en disco (evita quedar con un target/ viejo en Eclipse)
    for (Path path : candidateFiles()) {
      if (Files.isRegularFile(path)) {
        try (Reader reader = Files.newBufferedReader(path, StandardCharsets.UTF_8)) {
          props.load(reader);
          if (!isMissing(props.getProperty("email"))) {
            return props;
          }
        } catch (IOException e) {
          throw new IllegalStateException("No se pudo leer " + path.toAbsolutePath(), e);
        }
      }
    }

    // 2) Classpath
    try (InputStream in =
        TestConfig.class.getClassLoader().getResourceAsStream("config.properties")) {
      if (in != null) {
        props.load(in);
      }
    } catch (IOException e) {
      throw new IllegalStateException("No se pudo leer config.properties del classpath", e);
    }
    return props;
  }

  private static Path[] candidateFiles() {
    Path cwd = Paths.get("").toAbsolutePath();
    return new Path[] {
      cwd.resolve("src/test/resources/config.properties"),
      cwd.resolve("automation/src/test/resources/config.properties"),
      Paths.get(
          "E:/Projects/Arreo/PR3B-Sistema-de-Registro-de-Ganado-GSILVA/automation/src/test/resources/config.properties")
    };
  }
}
