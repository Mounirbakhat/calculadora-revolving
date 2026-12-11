
const botonCalcular = document.getElementById("calcular");
const botonNuevaSimulacion = document.getElementById("nuevaSimulacion");

// FORMATO Y REDONDEO
function redondear(valor) {
    return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function euros(valor) {
    return new Intl.NumberFormat("es-ES", {
        style: "currency",
        currency: "EUR"
    }).format(valor);
}

// SIMULACIÓN DE AMORTIZACIÓN
function simularAmortizacion(limite, deuda, cuotaCliente, interes, seguro, factor) {

    const tinMinimo = interes + factor;
    const cuotaMinimaBase = redondear(deuda * tinMinimo);

    let capitalPendiente = deuda;
    let totalIntereses = 0;
    let totalSeguro = 0;
    let totalPagado = 0;

    const cuadro = [];

    for (let mes = 1; mes <= 120; mes++) {

        const interesesMes = redondear(
            capitalPendiente * interes
        );

        const seguroMes = redondear(
            (capitalPendiente + interesesMes) * seguro
        );

        const cuotaMinimaMes = redondear(
            cuotaMinimaBase + seguroMes
        );

        // Exceso del límite: se aplica únicamente en la primera cuota.
        let excesoLimite = 0;

        if (mes === 1) {
            const deudaConCostes = redondear(
                capitalPendiente + interesesMes + seguroMes
            );

            excesoLimite = redondear(
                Math.max(deudaConCostes - limite, 0)
            );
        }

        // Aplicar la cuota propuesta o la cuota mínima.
        const cuotaBaseAplicada = Math.max(
            cuotaCliente,
            cuotaMinimaMes
        );

        // El exceso se suma siempre a la primera cuota.
        let importeRecibo = redondear(
            cuotaBaseAplicada + excesoLimite
        );

        const importeNecesario = redondear(
            capitalPendiente + interesesMes + seguroMes
        );

        importeRecibo = Math.min(
            importeRecibo,
            importeNecesario
        );

        const capitalAmortizado = redondear(
            importeRecibo - interesesMes - seguroMes
        );

        let nuevoCapital = redondear(
            capitalPendiente - capitalAmortizado
        );

        if (nuevoCapital <= 0.01) {
            nuevoCapital = 0;
        }

        cuadro.push({
            mes,
            intereses: interesesMes,
            seguro: seguroMes,
            excesoLimite,
            cuota: importeRecibo,
            capitalAmortizado,
            capitalPendiente: nuevoCapital,
            cuotaMinima: cuotaMinimaMes
        });

        totalIntereses = redondear(
            totalIntereses + interesesMes
        );

        totalSeguro = redondear(
            totalSeguro + seguroMes
        );

        totalPagado = redondear(
            totalPagado + importeRecibo
        );

        capitalPendiente = nuevoCapital;

        if (capitalPendiente === 0) {
            break;
        }
    }

    const primerMes = cuadro[0];

    return {
        cuotaMinima: primerMes.cuotaMinima,
        excesoLimite: primerMes.excesoLimite,
        primeraCuota: primerMes.cuota,
        segundaCuota: cuadro.length > 1 ? cuadro[1].cuota : 0,
        ultimaCuota: cuadro[cuadro.length - 1].cuota,
        meses: cuadro.length,
        totalIntereses,
        totalSeguro,
        totalPagado,
        liquidada: capitalPendiente === 0,
        cuadro
    };
}

// TABLA DE EVOLUCIÓN MENSUAL
// TABLA DE EVOLUCIÓN MENSUAL
function mostrarTabla(cuadro) {

    const contenedor = document.getElementById("detalleAmortizacion");

    if (!contenedor) {
        console.error("No se encuentra el contenedor detalleAmortizacion");
        return;
    }

    contenedor.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Mes</th>
                    <th>Cuota</th>
                    <th>Intereses</th>
                    <th>Seguro</th>
                    <th>Capital amortizado</th>
                    <th>Capital pendiente</th>
                </tr>
            </thead>

            <tbody>
                ${cuadro.map(fila => `
                    <tr>
                        <td>${fila.mes}</td>
                        <td>${euros(fila.cuota)}</td>
                        <td>${euros(fila.intereses)}</td>
                        <td>${euros(fila.seguro)}</td>
                        <td>${euros(fila.capitalAmortizado)}</td>
                        <td>${euros(fila.capitalPendiente)}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

// GRÁFICO DE CAPITAL PENDIENTE
function mostrarGrafico(cuadro, deudaInicial) {

    const contenedor = document.getElementById("graficoCapital");

    const ancho = 900;
    const alto = 300;
    const margenIzquierdo = 65;
    const margenDerecho = 25;
    const margenSuperior = 25;
    const margenInferior = 45;

    const anchoUtil = ancho - margenIzquierdo - margenDerecho;
    const altoUtil = alto - margenSuperior - margenInferior;

    const maxCapital = Math.max(deudaInicial, 1);

    const puntos = cuadro.map((fila, indice) => {

        const x = margenIzquierdo +
            (cuadro.length === 1
                ? anchoUtil
                : indice * anchoUtil / (cuadro.length - 1));

        const y = margenSuperior +
            altoUtil * (1 - fila.capitalPendiente / maxCapital);

        return {
            x,
            y,
            mes: fila.mes,
            capital: fila.capitalPendiente
        };
    });

    const linea = puntos
        .map(p => `${p.x},${p.y}`)
        .join(" ");

    const area = [
        `${margenIzquierdo},${margenSuperior + altoUtil}`,
        ...puntos.map(p => `${p.x},${p.y}`),
        `${margenIzquierdo + anchoUtil},${margenSuperior + altoUtil}`
    ].join(" ");

    const marcas = [0, 0.25, 0.5, 0.75, 1];

    const guias = marcas.map(proporcion => {
        const y = margenSuperior + altoUtil * (1 - proporcion);
        const importe = maxCapital * proporcion;

        return `
            <line x1="${margenIzquierdo}" y1="${y}"
                x2="${ancho - margenDerecho}" y2="${y}"
                stroke="#e5edf2" stroke-width="1"/>

            <text x="${margenIzquierdo - 10}" y="${y + 4}"
                text-anchor="end" font-size="12" fill="#718096">
                ${Math.round(importe).toLocaleString("es-ES")} €
            </text>
        `;
    }).join("");

    const etiquetas = puntos
        .filter((p, i) =>
            i === 0 ||
            i === puntos.length - 1 ||
            (i + 1) % Math.max(1, Math.ceil(puntos.length / 6)) === 0
        )
        .map(p => `
            <text x="${p.x}" y="${alto - 12}"
                text-anchor="middle" font-size="12" fill="#718096">
                ${p.mes}
            </text>
        `).join("");

    const ultimo = puntos[puntos.length - 1];

    contenedor.innerHTML = `
        <div style="width:100%; overflow-x:auto;">
            <svg viewBox="0 0 ${ancho} ${alto}"
                role="img"
                aria-label="Evolución del capital pendiente durante la amortización"
                style="width:100%; min-width:500px; height:auto; display:block;">

                ${guias}

                <polygon points="${area}"
                    fill="#d8eeee"
                    opacity="0.65"/>

                <polyline points="${linea}"
                    fill="none"
                    stroke="#159b9a"
                    stroke-width="4"
                    stroke-linecap="round"
                    stroke-linejoin="round"/>

                ${puntos.filter((p, i) =>
                    i === 0 || i === puntos.length - 1
                ).map(p => `
                    <circle cx="${p.x}" cy="${p.y}" r="5"
                        fill="#087e83"/>
                `).join("")}

                ${etiquetas}
            </svg>
        </div>

        <div style="
            display:flex;
            justify-content:space-between;
            flex-wrap:wrap;
            gap:12px;
            padding:12px 18px;
            color:#526579;
            font-size:14px;
        ">
            <span>Capital inicial: <strong>${euros(deudaInicial)}</strong></span>
            <span>Capital final: <strong>${euros(ultimo.capital)}</strong></span>
            <span>Plazo: <strong>${cuadro.length} meses</strong></span>
        </div>
    `;
}

// BOTÓN CALCULAR
botonCalcular.addEventListener("click", function () {

    const valor = id => document.getElementById(id).value;

    const limite = Number(valor("limite"));
    const deuda = Number(valor("deuda"));
    const cuota = Number(valor("cuota"));
    const interes = Number(valor("interes"));

    const seguro = valor("seguro") === ""
        ? 0
        : Number(valor("seguro"));

    const factor = Number(valor("factor"));

    if (
        valor("limite") === "" ||
        valor("deuda") === "" ||
        valor("cuota") === "" ||
        valor("interes") === "" ||
        valor("factor") === ""
    ) {
        alert("Completa todos los campos obligatorios.");
        return;
    }

    if (
        ![limite, deuda, cuota, interes, seguro, factor]
            .every(Number.isFinite) ||
        limite <= 0 ||
        deuda <= 0 ||
        cuota <= 0 ||
        interes < 0 ||
        seguro < 0 ||
        factor < 0
    ) {
        alert("Revisa los importes y porcentajes introducidos.");
        return;
    }

    const resultado = simularAmortizacion(
        limite,
        deuda,
        cuota,
        interes / 100,
        seguro / 100,
        factor / 100
    );

    if (!resultado.liquidada) {
        alert(
            "La deuda no se ha liquidado en 120 meses. " +
            "Revisa los datos y el factor corrector."
        );
        return;
    }

    const cuotaInferiorMinimo =
        cuota < resultado.cuotaMinima;

    const aviso = cuotaInferiorMinimo
        ? `<p class="aviso">
            La cuota propuesta es inferior a la cuota mínima.
            Se aplicará la cuota mínima correspondiente,
            con el seguro incluido.
           </p>`
        : "";

    const avisoExceso = resultado.excesoLimite > 0
        ? `<p class="aviso">
            Se ha detectado un exceso sobre el límite de la tarjeta
            de <strong>${euros(resultado.excesoLimite)}</strong>.
            Este importe se ha incorporado íntegramente a la primera cuota.
           </p>`
        : "";

    // RESUMEN DE RESULTADOS
    const contenido = document.getElementById("contenidoResultados");

    contenido.innerHTML = `
        ${aviso}
        ${avisoExceso}

        <div class="resultado-principal">
            <span>Primera cuota aplicada (seguro incluido)</span>
            <strong>${euros(resultado.primeraCuota)}</strong>
        </div>

        <div class="resumen-resultados">

            <div>
                <span>Primer recibo</span>
                <strong>${euros(resultado.primeraCuota)}</strong>
            </div>

            <div>
                <span>Segunda cuota</span>
                <strong>${resultado.cuadro.length > 1
                    ? euros(resultado.segundaCuota)
                    : "No aplica"}</strong>
            </div>

            <div>
                <span>Último recibo</span>
                <strong>${euros(resultado.ultimaCuota)}</strong>
            </div>

            <div>
                <span>Plazo de amortización</span>
                <strong>${resultado.meses} meses</strong>
            </div>

            <div>
                <span>Total de intereses</span>
                <strong>${euros(resultado.totalIntereses)}</strong>
            </div>

            <div>
                <span>Total de seguro</span>
                <strong>${euros(resultado.totalSeguro)}</strong>
            </div>

            <div>
                <span>Total pagado</span>
                <strong>${euros(resultado.totalPagado)}</strong>
            </div>

        </div>
    `;

    // CARGAR TABLA Y GRÁFICO EN SUS CONTENEDORES
    mostrarTabla(resultado.cuadro);
    mostrarGrafico(resultado.cuadro, deuda);

    document.getElementById("resultados").classList.remove("oculto");

    document.getElementById("resultados").scrollIntoView({
        behavior: "smooth"
    });

});

// BOTÓN NUEVA SIMULACIÓN
botonNuevaSimulacion.addEventListener("click", function () {

    const campos = [
        "limite",
        "deuda",
        "cuota",
        "interes",
        "seguro",
        "factor"
    ];

    campos.forEach(id => {
        document.getElementById(id).value = "";
    });

    document.getElementById("contenidoResultados").innerHTML = "";

    document.getElementById("detalleAmortizacion").innerHTML = `
        <p class="mensaje-vacio">
            La evolución mensual aparecerá después de calcular la simulación.
        </p>
    `;

    document.getElementById("graficoCapital").innerHTML = `
        <p class="mensaje-vacio">
            El gráfico aparecerá después de calcular la simulación.
        </p>
    `;

    document.getElementById("resultados").classList.add("oculto");

    document.getElementById("limite").focus();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

});
