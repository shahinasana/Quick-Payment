frappe.listview_settings['Sales Invoice'] = {

    onload(listview) {

        listview.page.add_inner_button(
            "Quick Pay",
            function () {

                let d = new frappe.ui.Dialog({
                    title: "Customer Payment",
                
                    fields: [
                        {
                            fieldtype: "Link",
                            fieldname: "customer",
                            label: "Customer",
                            options: "Customer",
                            reqd: 1,
                
                            onchange: function () {

                                let customer = d.get_value("customer");
                    
                                if (!customer) return;
                    
                                frappe.call({
                                    method: "quick_pay.custom.sales_invoice_list.get_customer_invoices",
                                    args: {
                                        customer: customer
                                    },
                                    callback: function (r) {

                                        if (!r.message) return;
                                    
                                        d.set_value(
                                            "outstanding",
                                            r.message.total_outstanding
                                        );
                                    
                                        d.invoice_data = r.message.invoices || [];
                                    
                                        let html = `
                                            <table class="table table-bordered table-sm">
                                                <thead>
                                                    <tr>
                                                        <th>Invoice</th>
                                                        <th style="text-align:center">Posting Date</th>
                                                        <th style="text-align:center">Outstanding</th>
                                                        <th style="text-align:center">Allocate Amount</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                        `;
                                    
                                        d.invoice_data.forEach((row, idx) => {
                                    
                                            html += `
                                                <tr>
                                                    <td style="width:35%;">${row.invoice}</td>
                                                    <td style="width:20%;text-align:center">
                                                        ${frappe.datetime.str_to_user(row.posting_date)}
                                                    </td>
                                                    <td style="text-align:center">
                                                        ${format_currency(row.outstanding_amount)}
                                                    </td>
                                                    <td>
                                                        <input
                                                            type="number"
                                                            class="form-control allocate-amount"
                                                            data-index="${idx}"
                                                            min="0"
                                                            max="${row.outstanding_amount}"
                                                            step="0.01"
                                                            value="0"
                                                        >
                                                    </td>
                                                </tr>
                                            `;
                                        });
                                    
                                        html += `
                                                </tbody>
                                            </table>
                                        `;
                                    
                                        d.fields_dict.invoice_list.$wrapper.html(html);
                                    
                                        d.set_value("amount", 0);
                                    
                                        d.fields_dict.invoice_list.$wrapper.off(
                                            "input",
                                            ".allocate-amount"
                                        );
                                    
                                        d.fields_dict.invoice_list.$wrapper.on(
                                            "input",
                                            ".allocate-amount",
                                            function () {
                                    
                                                let total = 0;
                                    
                                                d.fields_dict.invoice_list.$wrapper
                                                    .find(".allocate-amount")
                                                    .each(function () {
                                    
                                                        let value = flt($(this).val());
                                    
                                                        let max = flt($(this).attr("max"));
                                    
                                                        if (value > max) {
                                    
                                                            frappe.show_alert({
                                                                message:
                                                                    `Amount cannot exceed Outstanding Amount (${max})`,
                                                                indicator: "orange"
                                                            });
                                    
                                                            value = max;
                                                            $(this).val(max);
                                                        }
                                    
                                                        total += value;
                                                    });
                                    
                                                d.set_value("amount", total);
                                            }
                                        );
                                    }
                                });
                            }
                        },
                
                        {
                            fieldtype: "Currency",
                            fieldname: "outstanding",
                            label: "Total Outstanding Amount",
                            read_only: 1
                        },
                
                        {
                            fieldtype: "HTML",
                            fieldname: "invoice_list",
                            label: "Outstanding Invoice List"
                        },
                
                        {
                            fieldtype: "Link",
                            fieldname: "mode_of_payment",
                            label: "Mode of Payment",
                            options: "Mode of Payment",
                            reqd: 1,
                        
                            onchange: function () {
                        
                                let mop = d.get_value("mode_of_payment");
                        
                                if (mop === "Cash") {
                        
                                    d.set_df_property(
                                        "reference_no",
                                        "hidden",
                                        1
                                    );

                                } else {
                        
                                    d.set_value("reference_no", "");
                        
                                    d.set_df_property(
                                        "reference_no",
                                        "hidden",
                                        0
                                    );   
                                }
                            }
                        },
                        
                        {
                            fieldtype: "Data",
                            fieldname: "reference_no",
                            label: "Reference No",
                            hidden: 1
                        },
                
                        {
                            fieldtype: "Currency",
                            fieldname: "amount",
                            label: "Total Allocated Amount",
                            read_only: 1
                        }
                    ],
                    primary_action_label: "Submit",

                    primary_action: async function(values) {

                        let allocations = [];
                    
                        d.fields_dict.invoice_list.$wrapper
                            .find(".allocate-amount")
                            .each(function () {
                    
                                let idx = $(this).data("index");
                                let allocated_amount = flt($(this).val());
                    
                                if (allocated_amount > 0) {
                    
                                    allocations.push({
                                        invoice: d.invoice_data[idx].invoice,
                                        allocated_amount: allocated_amount
                                    });
                                }
                            });
                    
                        if (!allocations.length) {
                            frappe.throw(
                                "Please enter an amount against at least one invoice"
                            );
                        }
                    
                        await frappe.call({
                            method: "quick_payment.custom.sales_invoice_list.create_quick_payment",
                            args: {
                                customer: values.customer,
                                mode_of_payment: values.mode_of_payment,
                                reference_no: values.reference_no,
                                allocations: JSON.stringify(allocations)
                            }
                        });
                    
                        frappe.show_alert({
                            message:
                                `₹ ${values.amount} received successfully from ${values.customer}`,
                            indicator: "green"
                        });
                    
                        d.hide();
                    
                        listview.refresh();
                    }
                });
                
               
                d.show();
                
            }
        );

    }
};