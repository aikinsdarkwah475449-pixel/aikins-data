// ===== WAITER - api/deliver.js =====
// This file lives on the server, NOT in the browser.
// Customers NEVER see this file. Only Vercel sees it.
// So we can safely use the secret key here via process.env.

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Only POST allowed" });
  }

  try {
    const { phone, bundle, bundle_name, network, amount, reference } = req.body;

    if (!phone || !bundle) {
      return res.status(400).json({ success: false, message: "Phone and bundle are required" });
    }

    // Get secret key from SECRET POCKET (Vercel Environment Variables)
    // We DO NOT write the real key here!
    const PADODATA_KEY = process.env.PADODATA_KEY;
    const PADODATA_URL = "https://api.padodatagh.online/api/v1/purchase";

    if (!PADODATA_KEY) {
      console.log("PADODATA_KEY is missing in Environment Variables!");
      return res.status(500).json({ success: false, message: "Server key not set - Admin must set PADODATA_KEY in Vercel" });
    }

    console.log("Waiter received order:", phone, bundle_name, reference);

    // Waiter talks to Kitchen (PadodataGH) with the secret key
    let padoRes = await fetch(PADODATA_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": PADODATA_KEY,
        "Authorization": "Bearer " + PADODATA_KEY
      },
      body: JSON.stringify({
        phone: phone,
        phoneNumber: phone,
        network: network || "MTN",
        bundle: bundle,
        bundle_code: bundle,
        package_id: bundle,
        bundle_name: bundle_name,
        amount: amount,
        reference: reference
      })
    });

    let data = await padoRes.json();
    console.log("PadodataGH Reply:", data);

    // If PadodataGH says success / pending / delivered
    if (data.status === "success" || data.success === true || data.status === "delivered" || data.status === "pending") {
      return res.status(200).json({ success: true, status: data.status, data: data });
    } else {
      return res.status(200).json({ success: false, status: data.status || "failed", data: data, message: data.message || "PadodataGH failed" });
    }

  } catch (e) {
    console.log("Waiter Error:", e);
    return res.status(500).json({ success: false, message: "Waiter error: " + e.message });
  }
        }
