
// ======================================
// 1. CONEXION CON SUPABASE
// ======================================

const URL_SUPABASE = "https://xtqqlnpegukcvnlvamxu.supabase.co";
const CLAVE_SUPABASE = "sb_publishable_srdXyfvN-Qa9R6wrg0h-oQ_p61X9V9x";

const clienteSupabase = window.supabase.createClient(
    URL_SUPABASE,
    CLAVE_SUPABASE
);


// ======================================
// 2. ELEMENTOS HTML
// ======================================

const formularioLogin = document.querySelector("#form-login");
const seccionLogin = document.querySelector("#seccion-login");
const sistema = document.querySelector("#sistema");

const correo = document.querySelector("#correo");
const password = document.querySelector("#password");

const mensajeLogin = document.querySelector("#mensaje-login");
const mensajeProducto = document.querySelector("#mensaje-producto");

const usuario = document.querySelector("#usuario");

const formularioProductos = document.querySelector("#form-productos");

const nombreProducto = document.querySelector("#nombre-producto");
const precioProducto = document.querySelector("#precio-producto");
const cantidadProducto = document.querySelector("#cantidad-producto");

const tablaProductos = document.querySelector("#tabla-productos");

const buscarProducto = document.querySelector("#buscar-producto");
const filtroStock = document.querySelector("#filtro-stock");

const cerrarSesion = document.querySelector("#cerrar-sesion");
const cancelarEdicion = document.querySelector("#cancelar-edicion");
const btnRegistrar = document.querySelector("#btn-registrar");
const tituloFormulario = document.querySelector("#titulo-formulario");


// ======================================
// 3. VARIABLES
// ======================================

let productos = [];
let productoEditando = null;
let sesionActual = null;


// ======================================
// 4. INICIAR SESION
// ======================================

formularioLogin.addEventListener("submit", async (e) => {

    e.preventDefault();

    mensajeLogin.textContent = "Verificando usuario...";

    const { data, error } = await clienteSupabase.auth.signInWithPassword({
        email: correo.value.trim(),
        password: password.value
    });

    if (error) {
        mensajeLogin.textContent = "Error: " + error.message;
        return;
    }

    mensajeLogin.textContent = "";

    await verificarSesion();

});


// ======================================
// 5. VERIFICAR SESION
// ======================================

async function verificarSesion() {

    const { data, error } = await clienteSupabase.auth.getSession();

    if (error) {
        console.error(error.message);
        return;
    }

    sesionActual = data.session;

    if (sesionActual) {

        seccionLogin.hidden = true;
        sistema.hidden = false;

        usuario.textContent = sesionActual.user.email;

        await consultarProductos();

    } else {

        seccionLogin.hidden = false;
        sistema.hidden = true;

        usuario.textContent = "";

    }
}


// ======================================
// 6. CERRAR SESION
// ======================================

cerrarSesion.addEventListener("click", async () => {

    const { error } = await clienteSupabase.auth.signOut();

    if (error) {
        alert("No se pudo cerrar sesión: " + error.message);
        return;
    }

    productos = [];
    tablaProductos.innerHTML = "";

    formularioLogin.reset();
    formularioProductos.reset();

    cancelarEdicion.hidden = true;
    productoEditando = null;

    await verificarSesion();

});




// ======================================
// 7. CONSULTAR PRODUCTOS (READ)
// ======================================

async function consultarProductos() {

    const { data, error } = await clienteSupabase
        .from("productos")
        .select("*")
        .order("id", { ascending: false });

    if (error) {

        console.error(error.message);

        mensajeProducto.textContent =
            "Error al consultar productos: " + error.message;

        return;
    }

    productos = data;

    mostrarProductos();

}


// ======================================
// 8. MOSTRAR PRODUCTOS
// ======================================

function mostrarProductos() {

    tablaProductos.innerHTML = "";

    const texto = buscarProducto.value.toLowerCase().trim();
    const filtro = filtroStock.value;

    const productosFiltrados = productos.filter(producto => {

        const coincideNombre = producto.nombre
            .toLowerCase()
            .includes(texto);

        const coincideStock =
            filtro === "todos" ||
            (filtro === "existencia" && producto.cantidad > 0) ||
            (filtro === "agotados" && producto.cantidad === 0);

        return coincideNombre && coincideStock;

    });

    if (productosFiltrados.length === 0) {

        tablaProductos.innerHTML = `
            <tr>
                <td colspan="5">No se encontraron productos.</td>
            </tr>
        `;

        return;
    }

    productosFiltrados.forEach(producto => {

        const total = Number(producto.precio) * producto.cantidad;

        const fila = document.createElement("tr");

        const celdaNombre = document.createElement("td");
        celdaNombre.textContent = producto.nombre;

        const celdaPrecio = document.createElement("td");
        celdaPrecio.textContent =
            "$" + Number(producto.precio).toFixed(2);

        const celdaCantidad = document.createElement("td");
        celdaCantidad.textContent = producto.cantidad;

        const celdaTotal = document.createElement("td");
        celdaTotal.textContent = "$" + total.toFixed(2);

        const celdaAcciones = document.createElement("td");

        const botonEditar = document.createElement("button");
        botonEditar.textContent = "Editar";

        botonEditar.addEventListener("click", () => {
            editarProducto(producto);
        });

        const botonEliminar = document.createElement("button");
        botonEliminar.textContent = "Eliminar";

        botonEliminar.addEventListener("click", () => {
            eliminarProducto(producto);
        });

        celdaAcciones.append(botonEditar, botonEliminar);

        fila.append(
            celdaNombre,
            celdaPrecio,
            celdaCantidad,
            celdaTotal,
            celdaAcciones
        );

        tablaProductos.appendChild(fila);

    });

}


// ======================================
// 9. REGISTRAR PRODUCTOS (CREATE)
// ======================================

formularioProductos.addEventListener("submit", async (e) => {

    e.preventDefault();

    const nombre = nombreProducto.value.trim();
    const precio = Number(precioProducto.value);
    const cantidad = Number(cantidadProducto.value);

    // VALIDACIONES

    if (nombre === "") {
        alert("Escribe el nombre del producto.");
        return;
    }

    if (!Number.isFinite(precio) || precio <= 0) {
        alert("El precio debe ser mayor a cero.");
        return;
    }

    if (!Number.isInteger(cantidad) || cantidad < 0) {
        alert("La cantidad debe ser un número entero igual o mayor a cero.");
        return;
    }

    if (!sesionActual) {
        alert("Debes iniciar sesión.");
        return;
    }

    // SI EXISTE UN PRODUCTO EN EDICION

    if (productoEditando !== null) {

        await actualizarProducto(
            productoEditando,
            nombre,
            precio,
            cantidad
        );

        return;
    }

    // REGISTRAR NUEVO PRODUCTO

    const { data, error } = await clienteSupabase
        .from("productos")
        .insert([{
            nombre: nombre,
            precio: precio,
            cantidad: cantidad,
            user_id: sesionActual.user.id
        }])
        .select()
        .single();

    if (error) {

        alert("Error al registrar: " + error.message);
        return;

    }

    await registrarMovimiento(
        data.id,
        nombre,
        "REGISTRO",
        null,
        cantidad
    );

    formularioProductos.reset();

    mensajeProducto.textContent = "Producto registrado correctamente.";

    await consultarProductos();

});


// ======================================
// 10. REGISTRAR MOVIMIENTOS
// ======================================

async function registrarMovimiento(
    productoId,
    nombre,
    tipo,
    cantidadAnterior,
    cantidadNueva
) {

    const { error } = await clienteSupabase.from("movimientos_inventario")
        .insert([{
            producto_id: productoId,
            nombre_producto: nombre,
            tipo: tipo,
            cantidad_anterior: cantidadAnterior,
            cantidad_nueva: cantidadNueva,
            user_id: sesionActual.user.id
        }]);

    if (error) {
        console.error("Error al guardar movimiento:", error.message);
    }

}


// ======================================
// 11. EDITAR PRODUCTOS
// ======================================

function editarProducto(producto) {

    productoEditando = producto.id;

    nombreProducto.value = producto.nombre;
    precioProducto.value = producto.precio;
    cantidadProducto.value = producto.cantidad;

    tituloFormulario.textContent = "Editar producto";

    btnRegistrar.textContent = "Guardar cambios";

    cancelarEdicion.hidden = false;

    document.querySelector(".formulario-productos")
        .scrollIntoView({ behavior: "smooth" });

}


// ======================================
// 12. ACTUALIZAR PRODUCTOS (UPDATE)
// ======================================

async function actualizarProducto(id, nombre, precio, cantidad) {

    const productoAnterior = productos.find(p => p.id === id);

    if (!productoAnterior) {
        alert("No se encontró el producto.");
        return;
    }

    const { error } = await clienteSupabase
        .from("productos")
        .update({
            nombre: nombre,
            precio: precio,
            cantidad: cantidad
        })
        .eq("id", id);

    if (error) {

        alert("Error al actualizar: " + error.message);
        return;

    }

    await registrarMovimiento(
        id,
        nombre,
        "EDICION",
        productoAnterior.cantidad,
        cantidad
    );

    cancelarFormularioEdicion();

    mensajeProducto.textContent = "Producto actualizado correctamente.";

    await consultarProductos();

}


// ======================================
// 13. CANCELAR EDICION
// ======================================

function cancelarFormularioEdicion() {

    productoEditando = null;

    formularioProductos.reset();

    tituloFormulario.textContent = "Registrar productos";

    btnRegistrar.textContent = "Registrar producto";

    cancelarEdicion.hidden = true;

}

cancelarEdicion.addEventListener("click", cancelarFormularioEdicion);


// ======================================
// 14. ELIMINAR PRODUCTOS (DELETE)
// ======================================

async function eliminarProducto(producto) {

    const confirmar = confirm(
        "¿Estás seguro de eliminar " + producto.nombre + "?"
    );

    if (!confirmar) {
        return;
    }

    // Guardar movimiento antes de eliminar

    await registrarMovimiento(
        null,
        producto.nombre,
        "ELIMINACION",
        producto.cantidad,
        0
    );

    const { error } = await clienteSupabase
        .from("productos")
        .delete()
        .eq("id", producto.id);

    if (error) {

        alert("Error al eliminar: " + error.message);
        return;

    }

    if (productoEditando === producto.id) {
        cancelarFormularioEdicion();
    }

    mensajeProducto.textContent = "Producto eliminado correctamente.";

    await consultarProductos();

}


// ======================================
// 15. BUSCADOR
// ======================================

buscarProducto.addEventListener("input", () => {

    mostrarProductos();

});


// ======================================
// 16. FILTRO DE EXISTENCIAS
// ======================================

filtroStock.addEventListener("change", () => {

    mostrarProductos();

});


// ======================================
// 17. INICIAR APLICACION
// ======================================

verificarSesion();
