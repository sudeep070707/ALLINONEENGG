(function (global) {
  "use strict";

  var SUPABASE_URL = "https://ffexkryzcymednhcqnmb.supabase.co";
  var SUPABASE_PUBLISHABLE_KEY = "sb_publishable__YQAS_F0FLqNdlJaP9mq1g_nOrl29Pi";

  function insertRow(tableName, payload) {
    var endpoint = SUPABASE_URL + "/rest/v1/" + encodeURIComponent(tableName);
    return fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_PUBLISHABLE_KEY,
        "Authorization": "Bearer " + SUPABASE_PUBLISHABLE_KEY,
        "Prefer": "return=minimal"
      },
      body: JSON.stringify(payload)
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (text) {
          var message = "Supabase request failed (" + response.status + ")";
          try {
            var parsed = JSON.parse(text);
            if (parsed && parsed.message) message = parsed.message;
          } catch (e) {}
          throw new Error(message);
        });
      }
      return { ok: true };
    });
  }

  global.AllInOneSupabase = {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    submitEnquiry: function (data) {
      return insertRow("enquiries", {
        full_name: data.fullName,
        email: data.email,
        whatsapp_number: data.whatsappNumber,
        place: data.place,
        product_name: data.productName || null,
        message: data.message || null
      });
    },
    submitOrder: function (order) {
      return insertRow("orders", {
        order_id: order.orderId,
        customer_name: order.customer.name,
        phone: order.customer.phone,
        pincode: order.customer.pincode,
        address: order.customer.address,
        payment_method: order.customer.paymentMethod,
        items: order.items.map(function (entry) {
          return {
            id: entry.product.id,
            name: entry.product.name,
            qty: entry.qty,
            unit_price: entry.product.price,
            line_total: entry.lineTotal
          };
        }),
        subtotal: order.subtotal,
        shipping: order.shipping,
        total: order.total,
        status: order.customer.paymentMethod === "Cash on Delivery"
          ? "cod_pending"
          : "submitted_simulated"
      });
    }
  };
})(window);
