var GMK_process     = {};

//        "NAME_SMENA": {"name": "NAME_SMENA","title": "Зміна","columnGroup": ""},
//        "PROCESS_POTERI": {"name": "PROCESS_POTERI","title": " ","columnGroup": "Втрати"},

GMK_process.defProperty = {
        "NAME": {"name": "NAME","title": "Назва","columnGroup": ""},
        "NUMBER": {"name": "NUMBER","title": "Номер","columnGroup": ""},
        "DATA": {"name": "DATA","title": "Дата","columnGroup": ""},
        "PROCESS_WEIGHT_BEFORE": {"name": "PROCESS_WEIGHT_BEFORE","title": " ","columnGroup": "Зважування ДО"},
        "WEIGHT_BEFORE": {"name": "WEIGHT_BEFORE","title": "Вага","columnGroup": "Зважування ДО"},
        "PROCESS_WEIGHT_AFTER": {"name": "PROCESS_WEIGHT_AFTER","title": " ","columnGroup": "Зважування ПІСЛЯ"},
        "WEIGHT_AFTER": {"name": "WEIGHT_AFTER","title": "Вага","columnGroup": "Зважування ПІСЛЯ"},
        "POTERI": {"name": "POTERI","title": "Вага","columnGroup": "Втрати"},
        "OTVES": {"name": "OTVES","title": "Отвеси","columnGroup": ""}    
    }

GMK_process.AfterChange = function(obj, objES, args){
	// Объект, содержащий все данные 
	var oData	        = args[0];
	// Измененное поле
	var field 	        = args[2];
	// Объект до изменений 
	var oldData         = args[3];
	// выбранный объект (счет или грид)
	var oRow            = args[4];
	// оригинальное редактируемое поле (для ___________STABLE)
	var origField       = args[5];
    
    if(field===null){
        GMK_process.createTabPropertyGrid(objES)
    }
//    console.log(obj)

    window.setTimeout(function(){
        $("#Data"+objES.id).height( 470 );
    }, 50)

    objES.userResize = function(){
        $("#Data"+objES.id).height( 470 );
    }
}

GMK_process.createTabPropertyGrid = function(objES){
    let obj = objES._getData();
    //$("#PROPERTY_GRID"+objES.id).height(300);
    
    $("#Data"+objES.id).height(470);
    $("#PROPERTY_GRID"+objES.id).css("background", "white");

    $("#PROPERTY_GRID"+objES.id).css("position", "absolute");
    $("#PROPERTY_GRID"+objES.id).css("height", "300px");
    //$("#PROPERTY_GRID"+objES.id).css("top", 94);
    //$("#PROPERTY_GRID"+objES.id).css("bottom", 55);
    $("#PROPERTY_GRID"+objES.id).css("left", 10);
    $("#PROPERTY_GRID"+objES.id).css("right", 12);
    $("#PROPERTY_GRID"+objES.id).css("border", "1px solid grey");
    $("#PROPERTY_GRID"+objES.id).css("border-radius", "4px");
    aData   = GMK_process.prepareJson(obj.COMMENT);
//    console.log(aData);
    GMK_process.createGrid(objES, aData);
}

GMK_process.prepareJson = function(cComment){ 
    let oProperty   = {}
    let aData       = [];
    let i           = 0;
    try {
        if(!!cComment){
            oProperty = JSON.parse(cComment);
        } else {
            oProperty = GMK_process.defProperty;
        }
    } catch(e) {
        oProperty = GMK_process.defProperty;
    }
    $.each(oProperty, function(key, row){
        if(row['name']!='NAME_SMENA' && row['name']!='PROCESS_POTERI' ){
            aData.push({
                id:i++, name:row['name'], 
                title:row['title'], 
                columnGroup:row['columnGroup'], 
                hidden:(!!row['hidden']?row['hidden']:false)
            })
        }
    })
    
    return aData;
}



GMK_process.createGrid  = function(objES, aData){
    let gridID  = "PROPERTY_GRID"+objES.id;
    
    let options = {
    	editable: true,
    	autoEdit:false,
    	enableAddRow: false,
    	enableCellNavigation: true,
    	asyncEditorLoading: false,
    	syncColumnCellResize: true,
    	forceFitColumns: true,
    	multiSelect: false,
    	enableTextSelectionOnCells:false,
    	showTopPanel: false,
    	enableColumnReorder: false,
    	createPreHeaderPanel: false,
    	showPreHeaderPanel: false,
    	createFooterRow: false, 
    	showFooterRow:false,
    	emulatePagingWhenScrolling:false,
    	footerRowHeight: 30,
    	rowHeight:24
    };
    	
    let columns = [
    		          { id: "name",	
    		            name: 'Стовбчик', 	
    		            field: "name", 
    		            width: 70,  
    		            cssClass: "valignRowLeft",
    		            headerCssClass: 'spBold'    
    		          },
    		          { id: "title",	
    		            name: 'Назва', 	
    		            field: "title", 
    		            width: 70,  
    		            cssClass: "valignRowLeft",
    		            headerCssClass: 'spBold',
    		            editor:Slick.Editors.Text
    		          },
    		          { id: "columnGroup",	
    		            name: 'Групування', 	
    		            field: "columnGroup", 
    		            width: 70,  
    		            cssClass: "valignRowLeft",
    		            headerCssClass: 'spBold',
    		            editor:Slick.Editors.Text    
    		          },
    		          { id: "hidden",	
    		            name: 'Сховати', 	
    		            field: "hidden", 
    		            width: 30,  
    		            cssClass: "defaultGrid",
    		            headerCssClass: 'spBold',
    		            formatter:spShowCheckbox
    		          }

    	          ]
    
    let oGrid;
    oGrid 			= new Slick.Data.DataView();
	oGrid.data      = aData;
    oGrid.grid 		= new Slick.Grid("#"+gridID, oGrid, columns, options);
   
	let oModel		= new Slick.CellSelectionModel({selectActiveRow: false});
	oGrid.grid.setSelectionModel(oModel);

	oGrid.grid.init();
   	oGrid.grid.render();
	oGrid.grid.resizeCanvas();
    oGrid.grid.autosizeColumns();

    oGrid.beginUpdate();
	oGrid.setItems(aData);
	oGrid.endUpdate();

	oGrid.grid.invalidateAllRows();
	oGrid.grid.render()
    oGrid.grid.setSelectedRows([0]);
    oGrid.grid.setActiveCell(0,0);
    oGrid.grid.focus();
    objES.propertyGrid  = oGrid;

	oGrid.grid.onClick.subscribe(function(e, args){
	    let oCols   = args.grid.getColumns()[args.cell];
        let oGrid   = args.grid.getData();
	    let aData   = oGrid.getItems();
	    if(oCols.id=='hidden'){
	        aData[args.row].hidden = (aData[args.row].hidden==1?0:1);
            oGrid.beginUpdate();
        	oGrid.setItems(aData);
        	oGrid.endUpdate();
        	args.grid.invalidateAllRows();
        	args.grid.render();
	    }
	})
}


GMK_process.prepareSettingsJSON  = function(obj){
    let oGrid   = obj.esObj.propertyGrid;
    let aData   = oGrid.data;
 
 	if( oGrid.grid.getEditorLock().isActive() ){
		oGrid.grid.getEditorLock().commitCurrentEdit()
	}	
    oProp       = GMK_process.convertArray2JSON(aData);
    obj.COMMENT = JSON.stringify(oProp);
    return obj
}

GMK_process.convertArray2JSON  = function(aData){
    let oProp   = {}
    for(let i=0; i<aData.length; i++){
        oItem               = {}    
        oItem['name']       = aData[i].name;
        oItem['title']      = aData[i].title;
        oItem['hidden']     = aData[i].hidden;
        oItem['columnGroup']= aData[i].columnGroup;
        oProp[aData[i].name]= oItem;
    }
    return oProp;
}

// Зміна властивості для позначених
GMK_process.replaceMarked  = function(gridID){
    var id 	        = Math.floor(Math.random() * 999999);
    var esID        = '_sp_ES_'+id;

    let oCell   = oGrids[gridID].loader.grid.getActiveCell();
    let aSel    = oGrids[gridID].loader.grid._getSelectedRows();
    let aCols   = oGrids[gridID].loader.grid.getColumns();
    if(oCell===null) return;
    if(aSel.length<1) return;
    let oCol    = aCols[oCell.cell];
    if(oCol.id=='NAME') return;
    var cField;
    var cProp;
    var oEsStru = {}
    

    if(oCol.id.indexOf("_HIDDEN")>0 ){
        cField  = strTran(oCol.id, "_HIDDEN", "");
        cProp   = "hidden";
    } else if(oCol.id.indexOf("_TITLE")>0 ){
        cField  = strTran(oCol.id, "_TITLE", "");
        cProp   = "title";
    } else {
        cField  = strTran(oCol.id, "_COLGROUP", "");
        cProp   = "columnGroup";
    }

    let params          = {};
	params.esName	    = 'simpleForm';
	// Только чтение настроек 
	params.readMode	    = 1;
	$.ajax({
		url: "/"+cRoot+"/views/dataSources/getESData.php",
		dataType: "json",
		data:spCryptParams(params),
		async: true,
		type: "POST",
		success:function(data){
			if(data.error){
				$('#bgDiv').hide();					
				return showError(data);
			}	
			var esStru  = data;
			var oData   = {};
			var fld     = {}
            fld.name    = "value";
            fld.title   = "Значення";
            if(cProp=='hidden'){
                fld.type    = "CB";
            } else {
                fld.type    = "C";
            }
            fld.hidden  = false;
            fld.value   = "";
            fld.arraySQL= "";
            fld.groups  = "";
            fld.width   = "";
            fld.height  = "";


            try{ $("#"+esID).remove(); } catch(e) {}
			$('<div id="'+esID+'"></div>').appendTo($('body'));
			esStru.title    = translateLng("msg_BD_HISTORY_NEW_VALUE");
			esStru.setData  = "function (oData){GMK_process.applyMarked(oData)}";
			esStru.fields.push(fld);
			esStru.width    = 300;
        	oForm = $("#"+esID).spEditScreen({
        				struc:esStru
        			});
            $("#"+esID).spEditScreen('FillAndOpen', oData);
            esObj   = $("#"+esID).spEditScreen('getObj');
            esObj.selectedRows  = aSel;
            esObj.gridID        = gridID;
            esObj.cField        = cField;
            esObj.cProp         = cProp;
            
		},
		error:function(a,b,x){
			$.messager.alert('Warning',"Помилка!\n\n" + x);
		}
	});	    
}


GMK_process.applyMarked  = function(oData){
    let newVal      = oData.value;
    let aSel        = oData.esObj.selectedRows;
    let cField      = oData.esObj.cField;
    let cProp       = oData.esObj.cProp;
    let aData       = oGrids[oData.esObj.gridID].loader.grid.getData();
    let aJson       = [];
    let oJson       = {};
    setWait();
    for(let i=0; i<aSel.length; i++){
        oJson                 = {};
        oJson.KODREG          = getSPID('GMK_PROCESS_DICT').KODREG;
        oJson.PRIZNAK         = getSPID('GMK_PROCESS_DICT').KODDOC;
        oJson.VIEWTYPE        = getSPID('GMK_PROCESS_DICT').VIEWTYPE;
        oJson.NWOBEFORE       = 1;
        oJson.CENTERPRISETAG  = {ENTERPRISE_TYPE:0};
        oJson.EVENT           = "DOCEDIT";
        oJson.KODDOC    = aData[aSel[i]].KODDOC;
        oJson.VERSION   = aData[aSel[i]].VERSION__;
        
        aProp           = GMK_process.prepareJson(aData[aSel[i]].COMMENT);
        var nPz         = aProp.findIndex(function(item){
            return item.name==cField;
        })

        if(nPz>=0){
            if(oData.esObj.cProp=='hidden'){
                aProp[nPz].hidden   = (newVal==1?true:false);
            } else {
                aProp[nPz][cProp]   = newVal;
            }
            oProp               = GMK_process.convertArray2JSON(aProp);
            oJson.DCOLD         = {"COMMENT":aData[aSel[i]].COMMENT, KODDOC:aData[aSel[i]].KODDOC};
            oJson.DC            = {"COMMENT":JSON.stringify(oProp),  KODDOC:aData[aSel[i]].KODDOC};
            oJson.DCCALC        = {};
            oJson.VAR           = {};
            
            aJson.push(oJson);
        }
    }
    console.log(aJson);
    applyDocObjStart(aJson, 1, null, function(){
        oGrids[oData.esObj.gridID].loader.refresh(true);
        oData.esObj.destroy();
    }, true)
}