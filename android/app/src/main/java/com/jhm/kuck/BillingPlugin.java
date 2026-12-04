package com.jhm.kuck;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.BillingClient.ProductType;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.android.billingclient.api.UnfetchedProduct;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Google Play billing for "Support Kuck". JS: Billing.prices() -> { prices: { id: "3,00 €" } };
 *  Billing.buy({ id }) -> { ok } or { pending }; Billing.restore() -> { owned: [ids], tipped }.
 *  "supporter" and "tip_big" are kept (acknowledged); "tip_small" is consumed so it can be given again. */
@CapacitorPlugin(name = "Billing")
public class BillingPlugin extends Plugin {
    private static final String SMALL = "tip_small";
    private static final String[] IDS = { SMALL, "supporter", "tip_big" };
    private BillingClient client;
    private final Map<String, ProductDetails> details = new HashMap<>();
    private PluginCall buying;
    // why the last step failed, passed to JS as the error code and shown small under the message ("setup:3")
    private String why = "";

    private interface Ready { void run(boolean ok); }

    private void connect(Ready then) {
        if (client == null) {
            client = BillingClient.newBuilder(getContext())
                .setListener(this::onPurchases)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
        }
        if (client.isReady()) { then.run(true); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                why = "setup:" + r.getResponseCode();
                then.run(r.getResponseCode() == BillingResponseCode.OK);
            }
            @Override public void onBillingServiceDisconnected() { }
        });
    }

    private void loadDetails(Ready then) {
        List<QueryProductDetailsParams.Product> list = new ArrayList<>();
        for (String id : IDS) list.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(ProductType.INAPP).build());
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(list).build(), (r, res) -> {
            if (r.getResponseCode() == BillingResponseCode.OK) for (ProductDetails d : res.getProductDetailsList()) details.put(d.getProductId(), d);
            StringBuilder w = new StringBuilder("products:" + r.getResponseCode() + "/" + details.size());
            try { for (UnfetchedProduct u : res.getUnfetchedProductList()) w.append(' ').append(u.getProductId()).append('=').append(u.getStatusCode()); } catch (Exception e) { /* older Play */ }
            why = w.toString();
            then.run(!details.isEmpty());
        });
    }

    @PluginMethod
    public void prices(PluginCall call) {
        connect(ok -> {
            if (!ok) { call.reject("unavailable", why); return; }
            loadDetails(got -> {
                JSObject p = new JSObject();
                for (ProductDetails d : details.values()) {
                    ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                    if (o != null) p.put(d.getProductId(), o.getFormattedPrice());
                }
                call.resolve(new JSObject().put("prices", p).put("why", why));
            });
        });
    }

    @PluginMethod
    public void buy(PluginCall call) {
        String id = call.getString("id", "");
        connect(ok -> {
            if (!ok) { call.reject("unavailable", why); return; }
            Ready go = got -> {
                ProductDetails d = details.get(id);
                if (d == null) { call.reject("no product", why); return; }
                buying = call;
                BillingFlowParams f = BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).build())).build();
                BillingResult r = client.launchBillingFlow(getActivity(), f);
                if (r.getResponseCode() != BillingResponseCode.OK) finishBuy(r.getResponseCode(), false);
            };
            if (details.containsKey(id)) go.run(true); else loadDetails(go);
        });
    }

    // the result of a purchase, also one that completes later (a pending payment)
    private void onPurchases(BillingResult r, List<Purchase> list) {
        if (r.getResponseCode() != BillingResponseCode.OK || list == null) { finishBuy(r.getResponseCode(), false); return; }
        boolean paid = false, pending = false;
        for (Purchase p : list) {
            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) { paid = true; settle(p); }
            else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) pending = true;
        }
        finishBuy(paid ? BillingResponseCode.OK : BillingResponseCode.ERROR, pending && !paid);
    }

    private void finishBuy(int code, boolean pending) {
        PluginCall c = buying;
        buying = null;
        if (c == null) return;
        if (pending) c.resolve(new JSObject().put("pending", true));
        else if (code == BillingResponseCode.OK || code == BillingResponseCode.ITEM_ALREADY_OWNED) c.resolve(new JSObject().put("ok", true));
        else if (code == BillingResponseCode.USER_CANCELED) c.reject("cancelled", "cancelled");
        else c.reject("failed", "buy:" + code);
    }

    // Google refunds a purchase that is not confirmed within three days: use up the small tip, keep the others
    private void settle(Purchase p) {
        if (!p.getProducts().contains(SMALL)) {
            if (!p.isAcknowledged()) client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
        } else client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), (r, t) -> { });
    }

    @PluginMethod
    public void restore(PluginCall call) {
        connect(ok -> {
            if (!ok) { call.reject("unavailable", why); return; }
            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build(), (r, list) -> {
                if (r.getResponseCode() != BillingResponseCode.OK) { call.reject("unavailable", "owned:" + r.getResponseCode()); return; }
                JSArray owned = new JSArray();
                boolean tipped = false;
                for (Purchase p : list) {
                    if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                    if (p.getProducts().contains(SMALL)) tipped = true;   // a tip paid while the app was closed
                    else for (String id : p.getProducts()) owned.put(id);
                    settle(p);
                }
                call.resolve(new JSObject().put("owned", owned).put("tipped", tipped));
            });
        });
    }
}
