
const botonCalcular = document.getElementById("calcular");
const botonNuevaSimulacion = document.getElementById("nuevaSimulacion");

function redondear(valor) {
    return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function euros(valor) {
    return new Intl.NumberFormat("es-ES", {
        style: "currency",
        currency: "EUR"
    }).format(valor);
}

function simularAmortizacion(limite, deuda, cuotaCliente, interes, seguro, factor) {

    // Cuota mínima calculada sobre el capital inicial,
    // siguiendo la fórmula del Excel.
    const tinMinimo = interes + factor;
    const cuotaMinimaBase = redondear(deuda * tinMinimo);

    let capitalPendiente = deuda;
    let totalIntereses = 0;
    let totalSeguro = 0;
    let totalPagado = 0;

    const cuadro = [];

    // El Excel tiene cálculos preparados hasta 120 meses.
    for (let mes = 1; mes <= 120; mes++) {

        // Intereses del mes.
        const interesesMes = redondear(
            capitalPendiente * interes
        );

        // Seguro sobre capital pendiente más intereses.
        const seguroMes = redondear(
            (capitalPendiente + interesesMes) * seguro
        );

        // Exceso sobre el límite de la tarjeta.
        // Se incorpora al recibo del mes correspondiente.
        const excesoLimite = redondear(
            Math.max(
                capitalPendiente + interesesMes + seguroMes - limite,
                0
            )
        );

        // Cuota mínima del mes con seguro incluido.
        const cuotaMinimaMes = redondear(
            cuotaMinimaBase + seguroMes
        );

        // Cuota propuesta más el exceso de límite.
        const cuotaPropuestaConExceso = redondear(
            cuotaCliente + excesoLimite
        );

        // Se aplica la cuota propuesta o la cuota mínima,
        // según cuál sea superior.
        let importeRecibo = Math.max(
            cuotaPropuestaConExceso,
            cuotaMinimaMes
        );

        // El recibo nunca supera el importe necesario para liquidar.
        const importeNecesario = redondear(
            capitalPendiente + interesesMes + seguroMes
        );

        importeRecibo = Math.min(
            importeRecibo,
            importeNecesario
        );

        // Capital amortizado.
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
        cuotaPropuestaConExceso: redondear(
            cuotaCliente + primerMes.excesoLimite
        ),
        excesoLimite: primerMes.excesoLimite,
        primeraCuota: primerMes.cuota,
        ultimaCuota: cuadro[cuadro.length - 1].cuota,
        meses: cuadro.length,
        totalIntereses,
        totalSeguro,
        totalPagado,
        liquidada: capitalPendiente === 0,
        cuadro
    };
}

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
        deuda > limite ||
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
        resultado.cuotaPropuestaConExceso < resultado.cuotaMinima;

    const aviso = cuotaInferiorMinimo
        ? `<p class="aviso">
            La cuota propuesta es inferior a la cuota mínima.
            Se aplicará una cuota de
            <strong>${euros(resultado.cuotaMinima)}</strong>,
            con el seguro incluido.
           </p>`
        : "";

    const avisoExceso = resultado.excesoLimite > 0
        ? `<p class="aviso">
            Se ha detectado un exceso sobre el límite de la tarjeta
            de <strong>${euros(resultado.excesoLimite)}</strong>.
            Este importe se ha incorporado a la primera cuota.
           </p>`
        : "";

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

    document.getElementById("resultados").classList.remove("oculto");

    document.getElementById("resultados").scrollIntoView({
        behavior: "smooth"
    });
});

// NUEVA SIMULACIÓN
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

    document.getElementById("resultados").classList.add("oculto");

    document.getElementById("limite").focus();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});
