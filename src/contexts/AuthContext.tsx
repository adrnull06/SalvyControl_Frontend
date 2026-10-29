 'use client';
import {createContext,useContext,useEffect,useState,useCallback} from 'react';
import {api,apiPost} from '@/lib/api';
export type Usuario={id:number;usuario:string;rol:'admin'|'superadmin'};
type AuthValue={usuario:Usuario|null;cargando:boolean;iniciar:(usuario:string,contrasena:string)=>Promise<void>;salir:()=>Promise<void>};
const AuthContext=createContext<AuthValue|null>(null);
export function AuthProvider({children}:{children:React.ReactNode}){
 const [usuario,setUsuario]=useState<Usuario|null>(null); const [cargando,setCargando]=useState(true);
 const refrescar=useCallback(async()=>{try{const r=await api<{usuario:Usuario}>('/auth/me');setUsuario(r.usuario);}catch{setUsuario(null);}finally{setCargando(false);}},[]);
 useEffect(()=>{void refrescar();const onExpired=()=>{setUsuario(null);if(!location.pathname.startsWith('/login')&&!location.pathname.startsWith('/rastreo')) location.replace('/login');};window.addEventListener('salvy:sesion-expirada',onExpired);return()=>window.removeEventListener('salvy:sesion-expirada',onExpired);},[refrescar]);
 const iniciar=async(u:string,p:string)=>{const r=await apiPost<{usuario:Usuario}>('/auth/login',{usuario:u,contrasena:p});setUsuario(r.usuario);};
 const salir=async()=>{try{await apiPost('/auth/logout',{});}finally{setUsuario(null);location.replace('/login');}};
 return <AuthContext.Provider value={{usuario,cargando,iniciar,salir}}>{children}</AuthContext.Provider>;
}
export function useAuth(){const v=useContext(AuthContext);if(!v)throw Error('AuthProvider requerido');return v;}
