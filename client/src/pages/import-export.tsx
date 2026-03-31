import React, { useState, useCallback, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest, authFetch, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Upload, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, FileSpreadsheet, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ParsedData {
  headers: string[];
  rows: string[][];
  rowCount: number;
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

interface ValidationResults {
  valid: number;
  errors: ValidationError[];
}

const TARGET_FIELDS = [
  { value: "firstName", label: "First Name *" },
  { value: "lastName", label: "Last Name *" },
  { value: "email", label: "Work Email *" },
  { value: "phone", label: "Phone" },
  { value: "departmentName", label: "Department (Name)" },
  { value: "designationTitle", label: "Designation (Title)" },
  { value: "gender", label: "Gender" },
  { value: "joiningDate", label: "Joining Date" },
  { value: "status", label: "Status" },
  { value: "ctc", label: "CTC (Annual)" },
  { value: "skip", label: "-- Skip this column --" },
];

const REQUIRED_FIELDS = ["firstName", "lastName", "email"];

export default function ImportExportPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedData | null>(null);
  const [fieldMappings, setFieldMappings] = useState<Record<string, string>>({});
  const [validationResults, setValidationResults] = useState<ValidationResults | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [validationProgress, setValidationProgress] = useState(0);
  const [skipInvalidRows, setSkipInvalidRows] = useState(false);
  const [importJobId, setImportJobId] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);

  const steps = [
    { number: 1, title: "Upload" },
    { number: 2, title: "Mapping" },
    { number: 3, title: "Validation" },
    { number: 4, title: "Preview" },
    { number: 5, title: "Processing" },
  ];

  // Step 1: Upload
  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (selectedFile.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 10MB",
        variant: "destructive",
      });
      return;
    }

    const extension = selectedFile.name.split(".").pop()?.toLowerCase();
    if (extension !== "csv") {
      toast({
        title: "Invalid file format",
        description: "Only .csv files are supported currently for client-side parsing.",
        variant: "destructive",
      });
      return;
    }

    setFile(selectedFile);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split(/\r?\n/).filter(line => line.trim() !== "");
      if (lines.length === 0) {
        toast({ title: "Empty file", variant: "destructive" });
        return;
      }

      const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ''));
      const rows = lines.slice(1).map(line => line.split(",").map(cell => cell.trim().replace(/^"|"$/g, '')));
      
      setParsedData({
        headers,
        rows,
        rowCount: rows.length,
      });

      // Auto-mapping
      const initialMappings: Record<string, string> = {};
      headers.forEach(header => {
        const match = TARGET_FIELDS.find(f => 
          f.label.toLowerCase().includes(header.toLowerCase()) || 
          f.value.toLowerCase() === header.toLowerCase().replace(/\s+/g, '')
        );
        if (match) {
          initialMappings[header] = match.value;
        } else {
          initialMappings[header] = "skip";
        }
      });
      setFieldMappings(initialMappings);
    };
    reader.readAsText(selectedFile);
  }, [toast]);

  // Step 3: Validation logic
  const validateData = async () => {
    if (!parsedData) return;
    setIsValidating(true);
    setValidationProgress(0);

    const interval = setInterval(() => {
      setValidationProgress(prev => Math.min(prev + 10, 90));
    }, 200);

    try {
      // Simulate API call or client-side validation
      const errors: ValidationError[] = [];
      let validCount = 0;

      parsedData.rows.forEach((row, rowIndex) => {
        let rowHasError = false;
        REQUIRED_FIELDS.forEach(reqField => {
          const csvHeader = Object.keys(fieldMappings).find(key => fieldMappings[key] === reqField);
          const colIndex = csvHeader ? parsedData.headers.indexOf(csvHeader) : -1;
          const value = colIndex !== -1 ? row[colIndex] : "";

          if (!value) {
            errors.push({
              row: rowIndex + 1,
              field: reqField,
              message: "Required field is missing",
            });
            rowHasError = true;
          }

          if (reqField === "email" && value && !/^\S+@\S+\.\S+$/.test(value)) {
            errors.push({
              row: rowIndex + 1,
              field: "email",
              message: "Invalid email format",
            });
            rowHasError = true;
          }
        });
        if (!rowHasError) validCount++;
      });

      setValidationResults({
        valid: validCount,
        errors,
      });
      setValidationProgress(100);
    } catch (err) {
      toast({ title: "Validation failed", variant: "destructive" });
    } finally {
      clearInterval(interval);
      setTimeout(() => setIsValidating(false), 500);
    }
  };

  // Step 5: Processing
  const startImport = async () => {
    if (!parsedData || !validationResults) return;
    setIsProcessing(true);
    setProcessedCount(0);

    const validRows = parsedData.rows.filter((_, idx) => {
      const hasError = validationResults.errors.some(e => e.row === idx + 1);
      return skipInvalidRows ? !hasError : validationResults.errors.length === 0;
    });

    let successCount = 0;
    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      const employeeData: any = {
        empId: `EMP-${Date.now()}-${i}`, // Generated if not mapped
        status: "active",
      };

      Object.entries(fieldMappings).forEach(([csvHeader, dbField]) => {
        if (dbField !== "skip") {
          const colIndex = parsedData.headers.indexOf(csvHeader);
          employeeData[dbField] = row[colIndex];
        }
      });

      try {
        await apiRequest("POST", "/api/employees", employeeData);
        successCount++;
        setProcessedCount(successCount);
      } catch (err) {
        console.error("Failed to import row", i, err);
      }
    }

    setIsProcessing(false);
    toast({
      title: "Import complete",
      description: `Successfully imported ${successCount} employees.`,
    });
    queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
    setCurrentStep(5);
  };

  const isMappingValid = useMemo(() => {
    const mappedValues = Object.values(fieldMappings);
    return REQUIRED_FIELDS.every(field => mappedValues.includes(field));
  }, [fieldMappings]);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <PageHeader 
        title="Import Employees" 
        description="Follow the steps to import employee records from a CSV file."
      />

      {/* Step Indicator */}
      <div className="flex items-center justify-center mb-8 gap-4">
        {steps.map((step) => (
          <React.Fragment key={step.number}>
            <div className="flex flex-col items-center">
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors",
                currentStep >= step.number ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground text-muted-foreground"
              )}>
                {currentStep > step.number ? <CheckCircle2 className="w-5 h-5" /> : step.number}
              </div>
              <span className={cn(
                "text-xs mt-1 font-medium",
                currentStep >= step.number ? "text-primary" : "text-muted-foreground"
              )}>
                {step.title}
              </span>
            </div>
            {step.number < 5 && (
              <div className={cn(
                "h-[2px] w-12 -mt-4",
                currentStep > step.number ? "bg-primary" : "bg-muted"
              )} />
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Step 1: Upload */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 1: Upload File</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div 
              className="border-2 border-dashed rounded-lg p-12 text-center hover:bg-muted/50 transition-colors cursor-pointer"
              onClick={() => document.getElementById("file-upload")?.click()}
            >
              <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-lg font-medium">Click to browse or drag & drop</p>
              <p className="text-sm text-muted-foreground">Support for .csv only (max 10MB)</p>
              <input 
                id="file-upload" 
                type="file" 
                className="hidden" 
                accept=".csv" 
                onChange={handleFileUpload}
              />
            </div>

            {file && parsedData && (
              <div className="flex items-center gap-4 p-4 border rounded-lg bg-muted/30">
                <FileSpreadsheet className="w-8 h-8 text-primary" />
                <div className="flex-1">
                  <p className="font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / 1024).toFixed(1)} KB • {parsedData.rowCount} estimated rows
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => { setFile(null); setParsedData(null); }}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            )}
          </CardContent>
          <CardFooter className="justify-end">
            <Button 
              disabled={!parsedData} 
              onClick={() => setCurrentStep(2)}
            >
              Proceed to Mapping <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 2: Mapping */}
      {currentStep === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 2: Map Fields</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>CSV Header</TableHead>
                  <TableHead>Target Field</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parsedData?.headers.map((header) => (
                  <TableRow key={header}>
                    <TableCell className="font-medium">{header}</TableCell>
                    <TableCell>
                      <Select 
                        value={fieldMappings[header]} 
                        onValueChange={(val) => setFieldMappings(prev => ({ ...prev, [header]: val }))}
                      >
                        <SelectTrigger className="w-[240px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TARGET_FIELDS.map(field => (
                            <SelectItem key={field.value} value={field.value}>
                              {field.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="mt-6 flex flex-wrap gap-2">
              {REQUIRED_FIELDS.map(field => {
                const isMapped = Object.values(fieldMappings).includes(field);
                const label = TARGET_FIELDS.find(f => f.value === field)?.label;
                return (
                  <Badge key={field} variant={isMapped ? "secondary" : "destructive"}>
                    {isMapped ? "✓" : "!"} {label}
                  </Badge>
                );
              })}
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" onClick={() => setCurrentStep(1)}>
              <ArrowLeft className="mr-2 w-4 h-4" /> Back
            </Button>
            <Button 
              disabled={!isMappingValid} 
              onClick={() => {
                setCurrentStep(3);
                validateData();
              }}
            >
              Proceed to Validation <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 3: Validation */}
      {currentStep === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 3: Validation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {isValidating ? (
              <div className="space-y-4 py-8 text-center">
                <Loader2 className="w-12 h-12 mx-auto animate-spin text-primary" />
                <p className="text-muted-foreground">Validating records...</p>
                <Progress value={validationProgress} className="max-w-md mx-auto" />
              </div>
            ) : validationResults && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 border rounded-lg bg-green-50 dark:bg-green-950/20">
                    <p className="text-sm text-green-600 font-medium">Valid Rows</p>
                    <p className="text-3xl font-bold text-green-700">{validationResults.valid}</p>
                  </div>
                  <div className="p-4 border rounded-lg bg-red-50 dark:bg-red-950/20">
                    <p className="text-sm text-red-600 font-medium">Rows with Errors</p>
                    <p className="text-3xl font-bold text-red-700">
                      {parsedData!.rowCount - validationResults.valid}
                    </p>
                  </div>
                </div>

                {validationResults.errors.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-destructive" />
                        Error Details
                      </h4>
                      <div className="flex items-center space-x-2">
                        <Checkbox 
                          id="skip-invalid" 
                          checked={skipInvalidRows}
                          onCheckedChange={(val) => setSkipInvalidRows(!!val)}
                        />
                        <label htmlFor="skip-invalid" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                          Skip invalid rows
                        </label>
                      </div>
                    </div>
                    <div className="border rounded-lg max-h-60 overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-20">Row #</TableHead>
                            <TableHead>Field</TableHead>
                            <TableHead>Error</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {validationResults.errors.map((error, idx) => (
                            <TableRow key={idx}>
                              <TableCell>{error.row}</TableCell>
                              <TableCell className="font-medium">{error.field}</TableCell>
                              <TableCell className="text-destructive text-sm">{error.message}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" onClick={() => setCurrentStep(2)}>
              <ArrowLeft className="mr-2 w-4 h-4" /> Back
            </Button>
            <Button 
              disabled={isValidating || (validationResults?.errors.length! > 0 && !skipInvalidRows)} 
              onClick={() => setCurrentStep(4)}
            >
              Proceed to Preview <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 4: Preview */}
      {currentStep === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 4: Preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-primary/5 p-4 rounded-lg flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-primary" />
              <p className="text-sm font-medium">
                You are about to import {skipInvalidRows ? validationResults?.valid : parsedData?.rowCount} employee records.
              </p>
            </div>

            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.entries(fieldMappings).filter(([_, val]) => val !== "skip").map(([csvHeader]) => (
                      <TableHead key={csvHeader}>{csvHeader}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedData?.rows.slice(0, 10).filter((_, idx) => {
                    if (!skipInvalidRows) return true;
                    return !validationResults?.errors.some(e => e.row === idx + 1);
                  }).map((row, idx) => (
                    <TableRow key={idx}>
                      {Object.entries(fieldMappings).filter(([_, val]) => val !== "skip").map(([csvHeader]) => {
                        const colIdx = parsedData.headers.indexOf(csvHeader);
                        return <TableCell key={csvHeader}>{row[colIdx]}</TableCell>;
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" onClick={() => setCurrentStep(3)}>
              <ArrowLeft className="mr-2 w-4 h-4" /> Back
            </Button>
            <Button onClick={startImport}>
              Confirm Import
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Step 5: Processing */}
      {currentStep === 5 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 5: {isProcessing ? "Processing..." : "Import Complete"}</CardTitle>
          </CardHeader>
          <CardContent className="py-12 text-center">
            {isProcessing ? (
              <div className="space-y-6">
                <Loader2 className="w-16 h-16 mx-auto animate-spin text-primary" />
                <div className="space-y-2">
                  <p className="text-xl font-semibold">Importing employees...</p>
                  <p className="text-muted-foreground">Processed {processedCount} records</p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <div className="space-y-2">
                  <p className="text-xl font-semibold">Success!</p>
                  <p className="text-muted-foreground">
                    {processedCount} employees have been successfully imported to HRNexus.
                  </p>
                </div>
                <Button onClick={() => setLocation("/employees")} className="mt-4">
                  View Employees
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
