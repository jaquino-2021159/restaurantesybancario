// Importo la función "create" de zustand, que es la que me permite crear un "store" (como una caja donde guardo el estado global de la app)
import { create } from 'zustand';

// Importo "persist" de zustand/middleware — este middleware hace que el estado se guarde en localStorage
// o sea que si el usuario recarga la página, no pierde la sesión
import { persist } from 'zustand/middleware';

// Importo mi instancia personalizada de axios que ya tiene configurada la URL base del backend
import api from '../../../shared/api/axios';

// Creo y exporto el store de autenticación usando create() de zustand
// Lo exporto como "useAuthStore" para poder usarlo como hook en cualquier componente
export const useAuthStore = create(
  // Envuelvo todo con "persist" para que el estado sobreviva al recargar la página
  persist(
    // Esta función recibe "set" que es la que uso para actualizar el estado del store
    (set) => ({
      
      // Estado inicial: el usuario empieza sin sesión, sin token, sin rol
      user: null,           // Aquí voy a guardar los datos del usuario cuando inicie sesión
      token: null,          // El token JWT que me da el backend para autenticar peticiones
      role: null,           // El rol del usuario (por ejemplo: 'CLIENT_ROLE', 'ADMIN_ROLE')
      isAuthenticated: false, // Boolean que me dice si el usuario está autenticado o no
      isLoading: false,     // Boolean para mostrar un loading mientras espero respuesta del backend

      // ---- FUNCIÓN DE LOGIN ----
      // Recibe el email y la contraseña que escribe el usuario en el formulario
      login: async (email, password) => {
        // Antes de hacer la petición, pongo isLoading en true para mostrar el spinner
        set({ isLoading: true });
        try {
          // Hago la petición POST al endpoint /auth/login enviando email y password
          const response = await api.post('/auth/login', { email, password });
          
          // Desestructuro la respuesta del backend: me interesa el token y los detalles del usuario
          const { token, userDetails } = response.data;

          // Si el usuario tiene rol lo uso, si no, le asigno 'CLIENT_ROLE' por defecto
          const userRole = userDetails?.role || 'CLIENT_ROLE';

          // Actualizo el store con los datos del usuario ya autenticado
          set({
            token,               // Guardo el token JWT
            user: userDetails,   // Guardo los datos del usuario
            role: userRole,      // Guardo el rol
            isAuthenticated: true, // Marcamos que ya está autenticado
            isLoading: false,    // Quitamos el loading
          });
          // Retorno éxito para que el componente sepa que todo salió bien
          return { success: true };
        } catch (error) {
          // Si algo falla, quito el loading
          set({ isLoading: false });
          // Intento agarrar el mensaje de error que manda el backend, o uno genérico
          const backendMessage = error.response?.data?.message;
          // También agarro el código de error por si necesito manejarlo diferente en el componente
          const backendCode = error.response?.data?.code;
          // Retorno el error para que el componente lo muestre al usuario
          return {
            success: false,
            error: backendMessage || 'Error al iniciar sesión',
            code: backendCode,
          };
        }
      },

      // ---- FUNCIÓN DE REGISTRO ----
      // Recibe un formData con todos los datos del formulario de registro
      register: async (formData) => {
        set({ isLoading: true }); // Activo el loading
        try {
          // Hago la petición POST al endpoint /auth/register con los datos del formulario
          const response = await api.post('/auth/register', formData);
          set({ isLoading: false }); // Quito el loading
          // Retorno el mensaje de éxito que manda el backend (por ejemplo: "Revisa tu email")
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false }); // Quito el loading aunque haya error
          return {
            success: false,
            error: error.response?.data?.message || 'Error al registrar usuario',
            // Si el backend manda errores de validación campo por campo, los guardo en details
            details: error.response?.data?.errors || [],
          };
        }
      },

      // ---- VERIFICAR EMAIL ----
      // El usuario recibe un token por correo y lo manda acá para verificar su cuenta
      verifyEmail: async (token) => {
        set({ isLoading: true });
        try {
          // Mando el token al backend para que verifique que el email es válido
          const response = await api.post('/auth/verify-email', { token });
          set({ isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message || 'Error al verificar email' };
        }
      },

      // ---- REENVIAR VERIFICACIÓN ----
      // Por si el usuario no recibió el correo de verificación y lo quiere de nuevo
      resendVerification: async (email) => {
        set({ isLoading: true });
        try {
          // Mando el email al backend para que reenvíe el correo de verificación
          const response = await api.post('/auth/resend-verification', { email });
          set({ isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message || 'Error al reenviar verificación' };
        }
      },

      // ---- OLVIDÉ MI CONTRASEÑA ----
      // El usuario manda su email para recibir un link de recuperación
      forgotPassword: async (email) => {
        set({ isLoading: true });
        try {
          // El backend recibe el email y manda un correo con el link/token para resetear
          const response = await api.post('/auth/forgot-password', { email });
          set({ isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message || 'Error al solicitar cambio de contraseña' };
        }
      },

      // ---- RESETEAR CONTRASEÑA ----
      // El usuario ya tiene el token que le llegó por correo y manda la nueva contraseña
      resetPassword: async (token, newPassword) => {
        set({ isLoading: true });
        try {
          // Mando el token + la nueva contraseña para que el backend la actualice
          const response = await api.post('/auth/reset-password', { token, newPassword });
          set({ isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message || 'Error al cambiar contraseña' };
        }
      },

      // ---- OBTENER PERFIL ----
      // Trae los datos actualizados del usuario desde el backend (por si cambió algo)
      getProfile: async () => {
        try {
          // Petición GET al perfil — el backend usa el token del header para saber quién es
          const response = await api.get('/auth/profile');
          // Actualizo el usuario en el store con los datos frescos que me manda el backend
          set({ user: response.data.data });
          return { success: true, data: response.data.data };
        } catch (error) {
          return { success: false, error: error.response?.data?.message || 'Error al cargar perfil' };
        }
      },

      // ---- ACTUALIZAR PERFIL ----
      // El usuario edita sus datos (nombre, teléfono, etc.) y los manda acá
      updateProfile: async (formData) => {
        set({ isLoading: true });
        try {
          // Petición PUT con los datos nuevos del usuario
          const response = await api.put('/auth/profile', formData);
          // Actualizo el store con los datos nuevos que me devuelve el backend
          set({ user: response.data.data, isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message || 'Error al actualizar perfil' };
        }
      },

      // ---- CAMBIAR CONTRASEÑA (usuario autenticado) ----
      // El usuario ya tiene sesión y quiere cambiar su contraseña desde el perfil
      changePassword: async (currentPassword, newPassword, confirmPassword) => {
        set({ isLoading: true });
        try {
          // Mando las tres: la actual (para verificar que sí es él), la nueva y la confirmación
          const response = await api.put('/auth/profile/change-password', {
            currentPassword,
            newPassword,
            confirmPassword,
          });
          set({ isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message || 'Error al cambiar contraseña' };
        }
      },

      // ---- CREAR GERENTE ----
      // Solo el admin puede usar esto — crea una cuenta con rol de gerente
      createManager: async (managerData) => {
        set({ isLoading: true });
        try {
          // Mando los datos del nuevo gerente al backend
          const response = await api.post('/auth/create-manager', managerData);
          set({ isLoading: false });
          // Retorno el mensaje y también los datos del gerente recién creado
          return { success: true, message: response.data.message, data: response.data.user };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message || 'Error al crear gerente' };
        }
      },

      // ---- CERRAR SESIÓN ----
      // Limpio todo el estado del store para que no quede rastro de la sesión
      logout: () => {
        set({ user: null, token: null, role: null, isAuthenticated: false });
        // Nota: zustand persist limpia el localStorage automáticamente al sobrescribir con nulls
      },
    }),
    {
      // Le digo a persist cómo se va a llamar la clave en el localStorage
      name: 'auth-storage',
      // Con partialize le digo QUÉ partes del estado quiero persistir (guardar en localStorage)
      // No guardo isLoading porque ese es temporal, no necesita persistirse
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        role: state.role,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);