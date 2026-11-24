
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "credit_packages": {
                  Row: {
                    "activo": boolean,"cantidad_creditos": number,"created_at": string,"id": string,"nombre": string,"precio_por_credito": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"cantidad_creditos": number,"created_at"?: string,"id"?: string,"nombre": string,"precio_por_credito": number
                  }
                  Update: {
                    "activo"?: boolean,"cantidad_creditos"?: number,"created_at"?: string,"id"?: string,"nombre"?: string,"precio_por_credito"?: number
                  }
                  Relationships: [
                    
                  ]
                },"credit_transactions": {
                  Row: {
                    "cantidad_creditos": number,"created_at": string,"credit_package_id": string | null,"estado_pago": Database["public"]['Enums']["estado_pago_credito"],"id": string,"monto_pagado": number,"pago_externo_id": string | null,"paid_at": string | null,"productora_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cantidad_creditos": number,"created_at"?: string,"credit_package_id"?: string | null,"estado_pago"?: Database["public"]['Enums']["estado_pago_credito"],"id"?: string,"monto_pagado": number,"pago_externo_id"?: string | null,"paid_at"?: string | null,"productora_id": string
                  }
                  Update: {
                    "cantidad_creditos"?: number,"created_at"?: string,"credit_package_id"?: string | null,"estado_pago"?: Database["public"]['Enums']["estado_pago_credito"],"id"?: string,"monto_pagado"?: number,"pago_externo_id"?: string | null,"paid_at"?: string | null,"productora_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "credit_transactions_credit_package_id_fkey"
      columns: ["credit_package_id"]
isOneToOne: false
      referencedRelation: "credit_packages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credit_transactions_productora_id_fkey"
      columns: ["productora_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_escaneres": {
                  Row: {
                    "accepted_at": string | null,"email": string,"estado": Database["public"]['Enums']["estado_invitacion"],"event_id": string,"id": string,"invited_at": string,"token": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"email": string,"estado"?: Database["public"]['Enums']["estado_invitacion"],"event_id": string,"id"?: string,"invited_at"?: string,"token"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"email"?: string,"estado"?: Database["public"]['Enums']["estado_invitacion"],"event_id"?: string,"id"?: string,"invited_at"?: string,"token"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_escaneres_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_escaneres_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_escaneres_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_vendedores": {
                  Row: {
                    "accepted_at": string | null,"email": string,"estado": Database["public"]['Enums']["estado_invitacion"],"event_id": string,"id": string,"invited_at": string,"token": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"email": string,"estado"?: Database["public"]['Enums']["estado_invitacion"],"event_id": string,"id"?: string,"invited_at"?: string,"token"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"email"?: string,"estado"?: Database["public"]['Enums']["estado_invitacion"],"event_id"?: string,"id"?: string,"invited_at"?: string,"token"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_vendedores_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_vendedores_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_vendedores_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "created_at": string,"descripcion": string | null,"estado": Database["public"]['Enums']["estado_evento"],"fecha": string,"id": string,"imagen_url": string | null,"lugar": string | null,"nombre": string,"productora_id": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"descripcion"?: string | null,"estado"?: Database["public"]['Enums']["estado_evento"],"fecha": string,"id"?: string,"imagen_url"?: string | null,"lugar"?: string | null,"nombre": string,"productora_id": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"descripcion"?: string | null,"estado"?: Database["public"]['Enums']["estado_evento"],"fecha"?: string,"id"?: string,"imagen_url"?: string | null,"lugar"?: string | null,"nombre"?: string,"productora_id"?: string,"slug"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_productora_id_fkey"
      columns: ["productora_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "access_token": string,"canal": Database["public"]['Enums']["canal_venta"],"cantidad_entradas": number,"created_at": string,"email": string,"entradas_enviadas_at": string | null,"estado_pago": Database["public"]['Enums']["estado_pago_orden"],"event_id": string,"id": string,"monto_total": number,"pago_externo_id": string | null,"paid_at": string | null,"price_tier_id": string,"reservada_hasta": string | null,"vendedor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token"?: string,"canal"?: Database["public"]['Enums']["canal_venta"],"cantidad_entradas": number,"created_at"?: string,"email": string,"entradas_enviadas_at"?: string | null,"estado_pago"?: Database["public"]['Enums']["estado_pago_orden"],"event_id": string,"id"?: string,"monto_total": number,"pago_externo_id"?: string | null,"paid_at"?: string | null,"price_tier_id": string,"reservada_hasta"?: string | null,"vendedor_id"?: string | null
                  }
                  Update: {
                    "access_token"?: string,"canal"?: Database["public"]['Enums']["canal_venta"],"cantidad_entradas"?: number,"created_at"?: string,"email"?: string,"entradas_enviadas_at"?: string | null,"estado_pago"?: Database["public"]['Enums']["estado_pago_orden"],"event_id"?: string,"id"?: string,"monto_total"?: number,"pago_externo_id"?: string | null,"paid_at"?: string | null,"price_tier_id"?: string,"reservada_hasta"?: string | null,"vendedor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_price_tier_id_event_id_fkey"
      columns: ["price_tier_id","event_id"]
isOneToOne: false
      referencedRelation: "price_tiers"
      referencedColumns: ["id","event_id"]
    },{
      foreignKeyName: "orders_vendedor_id_fkey"
      columns: ["vendedor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_configs": {
                  Row: {
                    "activo": boolean,"created_at": string,"credenciales_secret_id": string | null,"expira_at": string | null,"id": string,"mp_user_id": string | null,"proveedor": Database["public"]['Enums']["proveedor_pago"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"credenciales_secret_id"?: string | null,"expira_at"?: string | null,"id"?: string,"mp_user_id"?: string | null,"proveedor": Database["public"]['Enums']["proveedor_pago"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"credenciales_secret_id"?: string | null,"expira_at"?: string | null,"id"?: string,"mp_user_id"?: string | null,"proveedor"?: Database["public"]['Enums']["proveedor_pago"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_configs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"price_tiers": {
                  Row: {
                    "activacion": Database["public"]['Enums']["tipo_activacion"] | null,"activada_at": string | null,"cantidad_total": number,"cantidad_vendida": number,"estado": Database["public"]['Enums']["estado_tanda"],"event_id": string,"fecha_limite": string | null,"id": string,"nombre": string,"orden": number,"precio": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activacion"?: Database["public"]['Enums']["tipo_activacion"] | null,"activada_at"?: string | null,"cantidad_total": number,"cantidad_vendida"?: number,"estado"?: Database["public"]['Enums']["estado_tanda"],"event_id": string,"fecha_limite"?: string | null,"id"?: string,"nombre": string,"orden": number,"precio": number
                  }
                  Update: {
                    "activacion"?: Database["public"]['Enums']["tipo_activacion"] | null,"activada_at"?: string | null,"cantidad_total"?: number,"cantidad_vendida"?: number,"estado"?: Database["public"]['Enums']["estado_tanda"],"event_id"?: string,"fecha_limite"?: string | null,"id"?: string,"nombre"?: string,"orden"?: number,"precio"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "price_tiers_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "price_tiers_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "activo": boolean,"created_at": string,"credit_balance": number,"email": string,"id": string,"nombre": string | null,"rol": Database["public"]['Enums']["rol_usuario"]
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"credit_balance"?: number,"email": string,"id": string,"nombre"?: string | null,"rol"?: Database["public"]['Enums']["rol_usuario"]
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"credit_balance"?: number,"email"?: string,"id"?: string,"nombre"?: string | null,"rol"?: Database["public"]['Enums']["rol_usuario"]
                  }
                  Relationships: [
                    
                  ]
                },"tickets": {
                  Row: {
                    "codigo_qr": string,"created_at": string,"escaneado_por": string | null,"estado": Database["public"]['Enums']["estado_ticket"],"id": string,"order_id": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo_qr"?: string,"created_at"?: string,"escaneado_por"?: string | null,"estado"?: Database["public"]['Enums']["estado_ticket"],"id"?: string,"order_id": string,"used_at"?: string | null
                  }
                  Update: {
                    "codigo_qr"?: string,"created_at"?: string,"escaneado_por"?: string | null,"estado"?: Database["public"]['Enums']["estado_ticket"],"id"?: string,"order_id"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tickets_escaneado_por_fkey"
      columns: ["escaneado_por"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tickets_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "eventos_publicos": {
                  Row: {
                    "descripcion": string | null,"fecha": string,"id": string,"imagen_url": string | null,"lugar": string | null,"nombre": string,"precio_vigente": number | null,"productora": string | null,"slug": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "aceptar_invitaciones":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"activar_tanda":
{ Args: { "p_tier_id": string }; Returns: undefined
                           },
"admin_ajustar_creditos":
{ Args: { "p_cantidad": number,"p_motivo": string,"p_productora_id": string }; Returns: Json
                           },
"admin_ajustes_creditos":
{ Args: { "p_productora_id": string }; Returns: Json
                           },
"admin_listar_productoras":
{ Args: Record<PropertyKey, never>; Returns: {
              "activo": boolean,"created_at": string,"credit_balance": number,"creditos_comprados": number,"email": string,"entradas_vendidas": number,"eventos": number,"id": string,"nombre": string,"pagado_creditos": number,"recaudado_online": number
            }[]
                           },
"admin_metricas":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_reembolsos_pendientes":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"email": string,"evento": string,"id": string,"monto_total": number,"pago_externo_id": string,"productora": string
            }[]
                           },
"admin_set_productora_activa":
{ Args: { "p_activo": boolean,"p_productora_id": string }; Returns: undefined
                           },
"confirmar_compra_creditos":
{ Args: { "p_monto_pagado": number,"p_pago_externo_id": string,"p_transaction_id": string }; Returns: Json
                           },
"confirmar_orden_pagada":
{ Args: { "p_order_id": string,"p_pago_externo_id": string }; Returns: Json
                           },
"crear_orden":
{ Args: { "p_cantidad": number,"p_email": string,"p_slug": string }; Returns: Json
                           },
"crear_venta_manual":
{ Args: { "p_cantidad": number,"p_email": string,"p_event_id": string }; Returns: Json
                           },
"desconectar_cobro":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"eventos_para_escanear":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"generar_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"guardar_credenciales_mp":
{ Args: { "p_access_token": string,"p_expira_at": string,"p_mp_user_id": string,"p_productora_id": string,"p_refresh_token": string }; Returns: undefined
                           },
"iniciar_compra_creditos":
{ Args: { "p_package_id": string }; Returns: Json
                           },
"mis_paneles":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"obtener_credenciales_cobro":
{ Args: { "p_productora_id": string }; Returns: Json
                           },
"obtener_entradas":
{ Args: { "p_token": string }; Returns: Json
                           },
"obtener_evento_publico":
{ Args: { "p_slug": string }; Returns: Json
                           },
"obtener_invitacion":
{ Args: { "p_token": string }; Returns: Json
                           },
"rechazar_compra_creditos":
{ Args: { "p_transaction_id": string }; Returns: undefined
                           },
"registrar_intento_compra":
{ Args: { "p_clave": string,"p_max": number,"p_ventana_segundos": number }; Returns: boolean
                           },
"registrar_productora_google":
{ Args: { "p_nombre": string }; Returns: Json
                           },
"resumen_escaneo":
{ Args: { "p_event_id": string }; Returns: Json
                           },
"validar_entrada":
{ Args: { "p_codigo": string,"p_event_id": string }; Returns: Json
                           }
          }
          Enums: {
            "canal_venta": "ONLINE"|"MANUAL","estado_evento": "BORRADOR"|"PUBLICADO"|"FINALIZADO","estado_invitacion": "PENDIENTE"|"ACEPTADA"|"REVOCADA","estado_pago_credito": "PENDIENTE"|"PAGADO"|"RECHAZADO","estado_pago_orden": "PENDIENTE"|"PAGADO"|"RECHAZADO"|"EXPIRADO"|"REEMBOLSO_PENDIENTE","estado_tanda": "PENDIENTE"|"VIGENTE"|"AGOTADA"|"CERRADA","estado_ticket": "VALIDO"|"USADO","proveedor_pago": "MERCADOPAGO"|"STRIPE"|"MANUAL","rol_usuario": "SUPERADMIN"|"PRODUCTORA"|"VENDEDOR"|"ESCANER","tipo_activacion": "AUTOMATICA"|"MANUAL"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "canal_venta": ["ONLINE", "MANUAL"],"estado_evento": ["BORRADOR", "PUBLICADO", "FINALIZADO"],"estado_invitacion": ["PENDIENTE", "ACEPTADA", "REVOCADA"],"estado_pago_credito": ["PENDIENTE", "PAGADO", "RECHAZADO"],"estado_pago_orden": ["PENDIENTE", "PAGADO", "RECHAZADO", "EXPIRADO", "REEMBOLSO_PENDIENTE"],"estado_tanda": ["PENDIENTE", "VIGENTE", "AGOTADA", "CERRADA"],"estado_ticket": ["VALIDO", "USADO"],"proveedor_pago": ["MERCADOPAGO", "STRIPE", "MANUAL"],"rol_usuario": ["SUPERADMIN", "PRODUCTORA", "VENDEDOR", "ESCANER"],"tipo_activacion": ["AUTOMATICA", "MANUAL"]
          }
        }
} as const
