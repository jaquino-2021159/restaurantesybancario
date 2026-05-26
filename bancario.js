// Importo "create" de zustand para poder crear el store de estado global
import { create } from 'zustand';

// Importo "persist" para que el estado se quede guardado en localStorage al recargar
import { persist } from 'zustand/middleware';

// Importo el axios configurado con la URL base del backend bancario
import api from '../../../shared/api/axios';

// Importo el store de cuentas bancarias — lo necesito en el logout para limpiar las cuentas
import { useAccountStore } from '../../accounts/store/useAccountStore';

// Creo y exporto el store de autenticación para el sistema bancario
export const useAuthStore = create(
  // persist guarda el estado en localStorage para mantener la sesión activa al recargar
  persist(
    // "set" es la función que uso para actualizar cualquier parte del estado
    (set) => ({

      // Estado inicial — todo vacío porque nadie ha iniciado sesión aún
      user: null,             // Datos del usuario autenticado
      token: null,            // Token JWT para las peticiones autenticadas
      role: null,             // Rol del usuario en el sistema bancario
      isAuthenticated: false, // Indica si hay una sesión activa
      isLoading: false,       // Para mostrar spinner mientras carga algo

      // ---- FUNCIÓN DE LOGIN ----
      // En este proyecto acepta emailOrUsername (puede ser email o nombre de usuario)
      // Eso es diferente al de restaurantes que solo acepta email
      login: async (emailOrUsername, password) => {
        set({ isLoading: true }); // Activo el loading antes de la petición
        try {
          // Hago la petición POST al backend — noten que el campo se llama "emailOrUsername"
          // no solo "email" como en el otro proyecto
          const response = await api.post('/auth/login', { emailOrUsername, password });
          
          // Desestructuro token y userDetails de la respuesta
          const { token, userDetails } = response.data;

          // Actualizo el store con los datos de la sesión
          set({
            token,
            user: userDetails,
            // Acá directamente uso el rol que viene en userDetails, sin valor por defecto
            // porque en banca siempre debe venir definido desde el backend
            role: userDetails?.role,
            isAuthenticated: true,
            isLoading: false,
          });
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { 
            success: false, 
            error: error.response?.data?.message || 'Error al iniciar sesión' 
          };
        }
      },

      // ---- FUNCIÓN DE REGISTRO ----
      // En este proyecto el registro manda un FormData con multipart/form-data
      // porque probablemente incluye una foto de perfil o documento de identidad
      register: async (formData) => {
        set({ isLoading: true });
        try {
          // Noten el header 'Content-Type': 'multipart/form-data' — necesario para subir archivos
          const response = await api.post('/auth/register', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          set({ isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return {
            success: false,
            error: error.response?.data?.message || 'Error al registrar usuario',
          };
        }
      },

      // ---- OBTENER PERFIL ----
      // Trae los datos del usuario desde el backend para tenerlos frescos en el store
      getProfile: async () => {
        set({ isLoading: true }); // En este proyecto sí pone loading en getProfile (el de restaurantes no lo hacía)
        try {
          const response = await api.get('/auth/profile');
          // Guarda response.data.data si existe, sino usa response.data directamente
          // Esto es por si el backend manda la data en diferentes estructuras
          set({ user: response.data.data || response.data, isLoading: false });
          return { success: true };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message };
        }
      },

      // ---- ACTUALIZAR PERFIL ----
      // También usa multipart/form-data aquí porque el perfil bancario puede tener imagen
      updateProfile: async (formData) => {
        set({ isLoading: true });
        try {
          const response = await api.put('/auth/profile', formData, {
            // Necesito este header para que el backend entienda que viene un archivo adjunto
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          // Igual que en getProfile, manejo dos posibles estructuras de respuesta
          set({ user: response.data.data || response.data, isLoading: false });
          return { success: true, message: response.data.message };
        } catch (error) {
          set({ isLoading: false });
          return { success: false, error: error.response?.data?.message };
        }
      },

      // ---- CERRAR SESIÓN ----
      // Este logout es más completo que el de restaurantes — hace 3 cosas importantes
      logout: () => {
        // 1. Limpio las cuentas bancarias del usuario anterior usando el accountStore
        //    Esto es crítico: si no limpio las cuentas, un usuario nuevo podría ver las cuentas del anterior
        useAccountStore.getState().clearAccounts();
        
        // 2. Limpio el estado de autenticación en el store
        set({ user: null, token: null, role: null, isAuthenticated: false });
        
        // 3. Elimino manualmente la clave del localStorage para asegurar que no quede nada guardado
        //    En restaurantes no lo hacían, aquí sí por seguridad bancaria
        localStorage.removeItem('auth-storage');
      },

      // ---- VERIFICAR EMAIL ----
      // En este proyecto estas funciones NO ponen isLoading porque son más simples/secundarias
      verifyEmail: async (token) => {
        try {
          const response = await api.post('/auth/verify-email', { token });
          return { success: true, message: response.data.message };
        } catch (error) {
          return { success: false, error: error.response?.data?.message };
        }
      },

      // ---- OLVIDÉ MI CONTRASEÑA ----
      forgotPassword: async (email) => {
        try {
          const response = await api.post('/auth/forgot-password', { email });
          return { success: true, message: response.data.message };
        } catch (error) {
          return { success: false, error: error.response?.data?.message };
        }
      },

      // ---- RESETEAR CONTRASEÑA ----
      // En este proyecto se manda también "confirmPassword" a diferencia del de restaurantes
      // El backend bancario exige que confirmes la contraseña nueva desde el lado del servidor también
      resetPassword: async (token, newPassword, confirmPassword) => {
        try {
          const response = await api.post('/auth/reset-password', { 
            token, 
            newPassword, 
            confirmPassword  // Este campo extra no estaba en el de restaurantes
          });
          return { success: true, message: response.data.message };
        } catch (error) {
          return { success: false, error: error.response?.data?.message };
        }
      }
    }),
    {
      // Nombre de la clave en localStorage donde se guarda la sesión
      name: 'auth-storage',
      // Solo persisto estos 4 campos — isLoading no tiene sentido guardarlo
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        role: state.role,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);