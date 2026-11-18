package com.arreo.ganado;

import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.net.URI;
import java.time.Duration;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.Keys;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.edge.EdgeDriver;
import org.openqa.selenium.edge.EdgeOptions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

/**
 * LLTC-02: Registrar animal — Registro de Ganado.
 *
 * <p>Precondiciones: sesión válida (login) y frontend en http://localhost:3001.
 *
 * <p>Pasos: login → /animals/new → #tag + #name → Guardar → listado en {@code
 * http://localhost:3001/animals}.
 *
 * <p>Resultado esperado: el animal aparece en el listado de {@code /animals}.
 */
public class Lltc02RegistrarAnimalTest {

  private static final String ANIMALS_LIST_PATH = "/animals";

  private WebDriver driver;
  private WebDriverWait wait;

  @Before
  public void setUp() {
    EdgeOptions options = new EdgeOptions();
    driver = new EdgeDriver(options);
    driver.manage().window().maximize();
    driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(2));
    wait = new WebDriverWait(driver, Duration.ofSeconds(40));
  }

  @Test
  public void registrarAnimal_debeAparecerEnElListado() {
    String tag = "SEL-" + System.currentTimeMillis();
    String nombre = "Animal Selenium";
    String listUrl = TestConfig.baseUrl() + ANIMALS_LIST_PATH;

    login();
    waitUntilLocalDbReady();

    driver.get(TestConfig.baseUrl() + "/animals/new");
    wait.until(ExpectedConditions.visibilityOfElementLocated(By.id("tag")));
    wait.until(ExpectedConditions.visibilityOfElementLocated(By.xpath("//h1[contains(.,'Agregar Animal')]")));

    typeInto(By.id("tag"), tag);
    typeInto(By.id("name"), nombre);

    WebElement guardar =
        wait.until(
            ExpectedConditions.elementToBeClickable(
                By.xpath("//button[@type='submit' and (contains(.,'Guardar') or contains(.,'Guardando'))]")));
    guardar.click();

    // Importante: /animals/new también "contiene" /animals — hay que esperar el path exacto.
    boolean arrived =
        wait.until(
            d -> {
              if (isAnimalsListUrl(d.getCurrentUrl())) {
                return true;
              }
              // Si quedó en el formulario con error, cortar con mensaje claro.
              if (d.getCurrentUrl() != null && d.getCurrentUrl().contains("/animals/new")) {
                String body = d.findElement(By.tagName("body")).getText();
                if (body.contains("No se pudo")
                    || body.contains("Ya existe")
                    || body.contains("Sin conexión")
                    || body.contains("límite")
                    || body.contains("plan")) {
                  fail("No se pudo guardar el animal. Mensaje en pantalla: " + body);
                }
              }
              return false;
            });

    assertTrue("No se redirigió al listado " + listUrl + ". URL: " + driver.getCurrentUrl(), arrived);

    driver.get(listUrl);
    wait.until(d -> isAnimalsListUrl(d.getCurrentUrl()));
    wait.until(
        ExpectedConditions.visibilityOfElementLocated(
            By.cssSelector("input[placeholder='Buscar por nombre o ID...']")));

    WebElement buscar =
        driver.findElement(By.cssSelector("input[placeholder='Buscar por nombre o ID...']"));
    typeInto(buscar, tag);

    wait.until(ExpectedConditions.textToBePresentInElementLocated(By.tagName("body"), tag));
    assertTrue(
        "El animal no aparece en " + listUrl + ". Tag=" + tag,
        driver.findElement(By.tagName("body")).getText().contains(tag));
  }

  private void login() {
    driver.get(TestConfig.baseUrl() + "/login");
    wait.until(ExpectedConditions.visibilityOfElementLocated(By.id("email")));
    typeInto(By.id("email"), TestConfig.email());
    typeInto(By.id("password"), TestConfig.password());
    wait.until(
            ExpectedConditions.elementToBeClickable(
                By.xpath("//button[@type='submit' and contains(.,'Ingresar')]")))
        .click();
    wait.until(ExpectedConditions.urlContains("/dashboard"));
  }

  /** Espera a que PowerSync/SQLite local deje de mostrar "Cargando la base local…". */
  private void waitUntilLocalDbReady() {
    driver.get(TestConfig.baseUrl() + ANIMALS_LIST_PATH);
    wait.until(d -> isAnimalsListUrl(d.getCurrentUrl()));
    wait.until(
        d -> {
          String body = d.findElement(By.tagName("body")).getText();
          return !body.contains("Cargando la base local")
              && (body.contains("Gestión de Animales") || body.contains("Agregar Animal")
                  || body.contains("Listado de Animales") || body.contains("Buscar"));
        });
  }

  private void typeInto(By locator, String text) {
    typeInto(wait.until(ExpectedConditions.visibilityOfElementLocated(locator)), text);
  }

  private void typeInto(WebElement element, String text) {
    element.click();
    element.sendKeys(Keys.chord(Keys.CONTROL, "a"));
    element.sendKeys(Keys.DELETE);
    element.sendKeys(text);
  }

  /** True solo para el listado /animals (no /animals/new, /edit, /detail, etc.). */
  private static boolean isAnimalsListUrl(String url) {
    if (url == null) {
      return false;
    }
    try {
      String path = URI.create(url).getPath();
      if (path != null && path.endsWith("/") && path.length() > 1) {
        path = path.substring(0, path.length() - 1);
      }
      return ANIMALS_LIST_PATH.equals(path);
    } catch (IllegalArgumentException e) {
      return false;
    }
  }

  @After
  public void tearDown() {
    if (driver != null) {
      driver.quit();
    }
  }
}
