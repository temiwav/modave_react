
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
            "ad_expenses": {
                  Row: {
                    "amount": number,"campaign": string,"channel": string,"created_at": string,"created_by": string | null,"id": string,"notes": string | null,"spent_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"campaign": string,"channel": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"spent_on": string
                  }
                  Update: {
                    "amount"?: number,"campaign"?: string,"channel"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"notes"?: string | null,"spent_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ad_expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"addresses": {
                  Row: {
                    "city": string,"country": string,"created_at": string,"full_name": string,"id": string,"is_default": boolean,"label": string | null,"line1": string,"line2": string | null,"phone": string,"postal_code": string | null,"state": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"country"?: string,"created_at"?: string,"full_name": string,"id"?: string,"is_default"?: boolean,"label"?: string | null,"line1": string,"line2"?: string | null,"phone": string,"postal_code"?: string | null,"state"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "city"?: string,"country"?: string,"created_at"?: string,"full_name"?: string,"id"?: string,"is_default"?: boolean,"label"?: string | null,"line1"?: string,"line2"?: string | null,"phone"?: string,"postal_code"?: string | null,"state"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "addresses_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_name": string,"actor_role": string | null,"created_at": string,"detail": string | null,"entity": string | null,"entity_id": string | null,"id": string,"metadata": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_name"?: string,"actor_role"?: string | null,"created_at"?: string,"detail"?: string | null,"entity"?: string | null,"entity_id"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_name"?: string,"actor_role"?: string | null,"created_at"?: string,"detail"?: string | null,"entity"?: string | null,"entity_id"?: string | null,"id"?: string,"metadata"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"banners": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"image_url": string,"link_url": string | null,"placement": string,"sort_order": number,"subtitle": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"image_url": string,"link_url"?: string | null,"placement": string,"sort_order"?: number,"subtitle"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"image_url"?: string,"link_url"?: string | null,"placement"?: string,"sort_order"?: number,"subtitle"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blog_posts": {
                  Row: {
                    "active": boolean,"author": string,"category": string | null,"content": (string)[],"created_at": string,"excerpt": string,"id": string,"image_url": string | null,"published_at": string | null,"read_minutes": number | null,"slug": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"author"?: string,"category"?: string | null,"content"?: (string)[],"created_at"?: string,"excerpt"?: string,"id"?: string,"image_url"?: string | null,"published_at"?: string | null,"read_minutes"?: number | null,"slug": string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"author"?: string,"category"?: string | null,"content"?: (string)[],"created_at"?: string,"excerpt"?: string,"id"?: string,"image_url"?: string | null,"published_at"?: string | null,"read_minutes"?: number | null,"slug"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"brands": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"logo_url": string | null,"name": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"logo_url"?: string | null,"name": string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"logo_url"?: string | null,"name"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "active": boolean,"created_at": string,"description": string | null,"featured": boolean,"id": string,"image_url": string | null,"name": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"featured"?: boolean,"id"?: string,"image_url"?: string | null,"name": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"featured"?: boolean,"id"?: string,"image_url"?: string | null,"name"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"contact_messages": {
                  Row: {
                    "created_at": string,"email": string,"handled": boolean,"id": string,"message": string,"name": string,"subject": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"handled"?: boolean,"id"?: string,"message": string,"name": string,"subject": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"handled"?: boolean,"id"?: string,"message"?: string,"name"?: string,"subject"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coupon_redemptions": {
                  Row: {
                    "coupon_id": string,"created_at": string,"id": string,"order_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "coupon_id": string,"created_at"?: string,"id"?: string,"order_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "coupon_id"?: string,"created_at"?: string,"id"?: string,"order_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupon_redemptions_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coupon_redemptions_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coupon_redemptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"coupons": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"description": string | null,"discount_type": string,"discount_value": number,"end_date": string | null,"id": string,"maximum_discount": number | null,"minimum_purchase": number | null,"start_date": string | null,"updated_at": string,"usage_limit": number | null,"used_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"description"?: string | null,"discount_type": string,"discount_value": number,"end_date"?: string | null,"id"?: string,"maximum_discount"?: number | null,"minimum_purchase"?: number | null,"start_date"?: string | null,"updated_at"?: string,"usage_limit"?: number | null,"used_count"?: number
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"description"?: string | null,"discount_type"?: string,"discount_value"?: number,"end_date"?: string | null,"id"?: string,"maximum_discount"?: number | null,"minimum_purchase"?: number | null,"start_date"?: string | null,"updated_at"?: string,"usage_limit"?: number | null,"used_count"?: number
                  }
                  Relationships: [
                    
                  ]
                },"faqs": {
                  Row: {
                    "active": boolean,"answer": string,"group_name": string | null,"id": string,"question": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"answer": string,"group_name"?: string | null,"id"?: string,"question": string,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"answer"?: string,"group_name"?: string | null,"id"?: string,"question"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"inventory_movements": {
                  Row: {
                    "actor": string,"created_at": string,"delta": number,"id": string,"order_id": string | null,"product_id": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor"?: string,"created_at"?: string,"delta": number,"id"?: string,"order_id"?: string | null,"product_id": string,"reason": string
                  }
                  Update: {
                    "actor"?: string,"created_at"?: string,"delta"?: number,"id"?: string,"order_id"?: string | null,"product_id"?: string,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inventory_movements_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "audience": string,"created_at": string,"id": string,"message": string,"read_at": string | null,"sent": boolean,"title": string,"type": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string,"created_at"?: string,"id"?: string,"message": string,"read_at"?: string | null,"sent"?: boolean,"title": string,"type"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "audience"?: string,"created_at"?: string,"id"?: string,"message"?: string,"read_at"?: string | null,"sent"?: boolean,"title"?: string,"type"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"order_events": {
                  Row: {
                    "actor": string,"created_at": string,"description": string | null,"event": string,"id": string,"label": string,"order_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor"?: string,"created_at"?: string,"description"?: string | null,"event": string,"id"?: string,"label": string,"order_id": string
                  }
                  Update: {
                    "actor"?: string,"created_at"?: string,"description"?: string | null,"event"?: string,"id"?: string,"label"?: string,"order_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "created_at": string,"id": string,"image_url": string | null,"line_total": number,"name": string,"order_id": string,"product_id": string | null,"quantity": number,"slug": string | null,"unit_price": number,"variation": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"image_url"?: string | null,"line_total": number,"name": string,"order_id": string,"product_id"?: string | null,"quantity": number,"slug"?: string | null,"unit_price": number,"variation"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"image_url"?: string | null,"line_total"?: number,"name"?: string,"order_id"?: string,"product_id"?: string | null,"quantity"?: number,"slug"?: string | null,"unit_price"?: number,"variation"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "admin_notes": string | null,"carrier_name": string | null,"cod_balance": number | null,"cod_commitment_fee": number | null,"commitment_fee_status": string | null,"coupon_code": string | null,"coupon_id": string | null,"created_at": string,"customer_email": string,"customer_name": string,"customer_phone": string | null,"delivered_at": string | null,"delivery_estimate": string | null,"delivery_fee": number,"delivery_method": string,"discount": number,"id": string,"idempotency_key": string | null,"inventory_reserved": boolean,"notes": string | null,"order_number": string,"order_status": string,"payment_method": string,"payment_reference": string | null,"payment_status": string,"pickup_details": Json | null,"shipped_at": string | null,"shipping_address": Json | null,"subtotal": number,"tax": number,"total": number,"tracking_number": string | null,"tracking_url": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_notes"?: string | null,"carrier_name"?: string | null,"cod_balance"?: number | null,"cod_commitment_fee"?: number | null,"commitment_fee_status"?: string | null,"coupon_code"?: string | null,"coupon_id"?: string | null,"created_at"?: string,"customer_email": string,"customer_name": string,"customer_phone"?: string | null,"delivered_at"?: string | null,"delivery_estimate"?: string | null,"delivery_fee"?: number,"delivery_method"?: string,"discount"?: number,"id"?: string,"idempotency_key"?: string | null,"inventory_reserved"?: boolean,"notes"?: string | null,"order_number": string,"order_status"?: string,"payment_method": string,"payment_reference"?: string | null,"payment_status"?: string,"pickup_details"?: Json | null,"shipped_at"?: string | null,"shipping_address"?: Json | null,"subtotal": number,"tax"?: number,"total": number,"tracking_number"?: string | null,"tracking_url"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "admin_notes"?: string | null,"carrier_name"?: string | null,"cod_balance"?: number | null,"cod_commitment_fee"?: number | null,"commitment_fee_status"?: string | null,"coupon_code"?: string | null,"coupon_id"?: string | null,"created_at"?: string,"customer_email"?: string,"customer_name"?: string,"customer_phone"?: string | null,"delivered_at"?: string | null,"delivery_estimate"?: string | null,"delivery_fee"?: number,"delivery_method"?: string,"discount"?: number,"id"?: string,"idempotency_key"?: string | null,"inventory_reserved"?: boolean,"notes"?: string | null,"order_number"?: string,"order_status"?: string,"payment_method"?: string,"payment_reference"?: string | null,"payment_status"?: string,"pickup_details"?: Json | null,"shipped_at"?: string | null,"shipping_address"?: Json | null,"subtotal"?: number,"tax"?: number,"total"?: number,"tracking_number"?: string | null,"tracking_url"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_coupon_id_fkey"
      columns: ["coupon_id"]
isOneToOne: false
      referencedRelation: "coupons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_settings": {
                  Row: {
                    "config": NonNullable<Json>,"provider": string,"public_key": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"provider": string,"public_key"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"provider"?: string,"public_key"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_transactions": {
                  Row: {
                    "amount": number,"created_at": string,"gateway_response": Json | null,"id": string,"kind": string,"order_id": string,"provider": string,"reference": string,"status": string,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"gateway_response"?: Json | null,"id"?: string,"kind"?: string,"order_id": string,"provider": string,"reference": string,"status"?: string,"verified_at"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"gateway_response"?: Json | null,"id"?: string,"kind"?: string,"order_id"?: string,"provider"?: string,"reference"?: string,"status"?: string,"verified_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_transactions_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "created_at": string,"id": string,"is_primary": boolean,"product_id": string,"sort_order": number,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_primary"?: boolean,"product_id": string,"sort_order"?: number,"url": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_primary"?: boolean,"product_id"?: string,"sort_order"?: number,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"brand_id": string | null,"category_id": string | null,"colors": (string)[],"created_at": string,"description": string,"details": (string)[],"featured": boolean,"id": string,"name": string,"original_price": number | null,"price": number,"rating": number | null,"review_count": number,"sizes": (string)[],"sku": string | null,"slug": string,"specifications": Json | null,"stock": number,"stock_status": string,"tags": (string)[],"thumbnail_url": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"brand_id"?: string | null,"category_id"?: string | null,"colors"?: (string)[],"created_at"?: string,"description"?: string,"details"?: (string)[],"featured"?: boolean,"id"?: string,"name": string,"original_price"?: number | null,"price": number,"rating"?: number | null,"review_count"?: number,"sizes"?: (string)[],"sku"?: string | null,"slug": string,"specifications"?: Json | null,"stock"?: number,"stock_status"?: string,"tags"?: (string)[],"thumbnail_url"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"brand_id"?: string | null,"category_id"?: string | null,"colors"?: (string)[],"created_at"?: string,"description"?: string,"details"?: (string)[],"featured"?: boolean,"id"?: string,"name"?: string,"original_price"?: number | null,"price"?: number,"rating"?: number | null,"review_count"?: number,"sizes"?: (string)[],"sku"?: string | null,"slug"?: string,"specifications"?: Json | null,"stock"?: number,"stock_status"?: string,"tags"?: (string)[],"thumbnail_url"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"phone": string | null,"role": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id": string,"phone"?: string | null,"role"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"phone"?: string | null,"role"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"store_settings": {
                  Row: {
                    "address": string | null,"branding": NonNullable<Json>,"contact": NonNullable<Json>,"currency": string,"delivery_fees": NonNullable<Json>,"free_delivery_threshold": number,"id": boolean,"payments": NonNullable<Json>,"pickup": NonNullable<Json>,"social": NonNullable<Json>,"store_name": string,"support_email": string,"support_phone": string,"tax_rate": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"branding"?: NonNullable<Json>,"contact"?: NonNullable<Json>,"currency"?: string,"delivery_fees"?: NonNullable<Json>,"free_delivery_threshold"?: number,"id"?: boolean,"payments"?: NonNullable<Json>,"pickup"?: NonNullable<Json>,"social"?: NonNullable<Json>,"store_name"?: string,"support_email"?: string,"support_phone"?: string,"tax_rate"?: number,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"branding"?: NonNullable<Json>,"contact"?: NonNullable<Json>,"currency"?: string,"delivery_fees"?: NonNullable<Json>,"free_delivery_threshold"?: number,"id"?: boolean,"payments"?: NonNullable<Json>,"pickup"?: NonNullable<Json>,"social"?: NonNullable<Json>,"store_name"?: string,"support_email"?: string,"support_phone"?: string,"tax_rate"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"testimonials": {
                  Row: {
                    "active": boolean,"author": string,"id": string,"image_url": string | null,"quote": string,"rating": number | null,"role": string | null,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"author": string,"id"?: string,"image_url"?: string | null,"quote": string,"rating"?: number | null,"role"?: string | null,"sort_order"?: number
                  }
                  Update: {
                    "active"?: boolean,"author"?: string,"id"?: string,"image_url"?: string | null,"quote"?: string,"rating"?: number | null,"role"?: string | null,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"webhook_events": {
                  Row: {
                    "event_id": string,"processed_at": string,"provider": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"processed_at"?: string,"provider": string
                  }
                  Update: {
                    "event_id"?: string,"processed_at"?: string,"provider"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "create_order":
{ Args: { "p_client_total": number,"p_coupon_code": string,"p_customer": Json,"p_delivery_method": string,"p_idempotency_key": string,"p_lines": Json,"p_notes": string,"p_payment_method": string,"p_shipping_address": Json,"p_user_id": string }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"update_order_status":
{ Args: { "p_actor_id"?: string,"p_actor_name"?: string,"p_detail"?: string,"p_order_id": string,"p_to_status": string }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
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
            
          }
        }
} as const
