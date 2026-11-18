package com.arreo.ganado;

import static org.junit.Assert.assertTrue;

import java.time.Duration;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.edge.EdgeDriver;
import org.openqa.selenium.edge.EdgeOptions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

/**
 * LLTC-01: Login exitoso — Registro de Ganado.
 *
 * <p>Precondiciones: frontend en http://localhost:3001 y usuario válido en config.properties.
 *
 * <p>Pasos: abrir /login → ingresar email/password → clic Ingresar.
 *
 * <p>Resultado esperado: redirección a /dashboard.
 */
public class Lltc01LoginExitosoTest {

  private WebDriver driver;
  private WebDriverWait wait;

  @Before
  public void setUp() {
    // Selenium Manager resuelve EdgeDriver automáticamente (sin .exe local).
    EdgeOptions options = new EdgeOptions();
    driver = new EdgeDriver(options);
    driver.manage().window().maximize();
    driver.manage().timeouts().implicitlyWait(Duration.ofSeconds(5));
    wait = new WebDriverWait(driver, Duration.ofSeconds(20));
  }

  @Test
  public void loginExitoso_debeRedirigirAlDashboard() {
    driver.get(TestConfig.baseUrl() + "/login");

    wait.until(ExpectedConditions.visibilityOfElementLocated(By.id("email")));
    driver.findElement(By.id("email")).sendKeys(TestConfig.email());
    driver.findElement(By.id("password")).sendKeys(TestConfig.password());

    WebElement botonIngresar =
        wait.until(
            ExpectedConditions.elementToBeClickable(
                By.xpath("//button[@type='submit' and contains(.,'Ingresar')]")));
    botonIngresar.click();

    wait.until(ExpectedConditions.urlContains("/dashboard"));
    String url = driver.getCurrentUrl();
    assertTrue("Se esperaba /dashboard, URL actual: " + url, url.contains("/dashboard"));
  }

  @After
  public void tearDown() {
    if (driver != null) {
      driver.quit();
    }
  }
}
